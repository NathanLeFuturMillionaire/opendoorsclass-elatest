CREATE TABLE public.partner_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  partner_id uuid NOT NULL REFERENCES public.partners(id) ON DELETE CASCADE,
  event_type text NOT NULL CHECK (event_type IN ('profile_view','whatsapp','phone','email','website','directions','social')),
  visitor_key text NOT NULL CHECK (length(visitor_key) BETWEEN 8 AND 64),
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX partner_events_partner_idx ON public.partner_events(partner_id, created_at DESC);
CREATE INDEX partner_events_dedup_idx ON public.partner_events(partner_id, event_type, visitor_key, created_at DESC);
GRANT SELECT ON public.partner_events TO authenticated;
GRANT ALL ON public.partner_events TO service_role;
ALTER TABLE public.partner_events ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Staff read partner events" ON public.partner_events FOR SELECT TO authenticated USING (public.pn_is_staff(auth.uid()));

CREATE OR REPLACE FUNCTION public.pn_track_event(_partner_id uuid, _event_type text, _visitor_key text)
RETURNS boolean LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF _event_type NOT IN ('profile_view','whatsapp','phone','email','website','directions','social') THEN RETURN false; END IF;
  IF _visitor_key IS NULL OR length(_visitor_key) NOT BETWEEN 8 AND 64 THEN RETURN false; END IF;
  IF NOT EXISTS (SELECT 1 FROM public.partners WHERE id=_partner_id AND status='active' AND archived_at IS NULL) THEN RETURN false; END IF;
  IF EXISTS (SELECT 1 FROM public.partner_events WHERE partner_id=_partner_id AND event_type=_event_type AND visitor_key=_visitor_key AND created_at > now() - interval '30 minutes') THEN RETURN false; END IF;
  INSERT INTO public.partner_events(partner_id,event_type,visitor_key) VALUES (_partner_id,_event_type,_visitor_key);
  RETURN true;
END $$;
REVOKE ALL ON FUNCTION public.pn_track_event(uuid,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn_track_event(uuid,text,text) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.pn_event_stats(_days integer)
RETURNS TABLE(partner_id uuid, partner_name text, event_type text, total bigint, visitors bigint)
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
BEGIN
  IF NOT public.pn_is_staff(auth.uid()) THEN RAISE EXCEPTION 'Accès réservé'; END IF;
  RETURN QUERY SELECT e.partner_id, p.name, e.event_type, count(*), count(DISTINCT e.visitor_key)
  FROM public.partner_events e JOIN public.partners p ON p.id=e.partner_id
  WHERE e.created_at > now() - make_interval(days => greatest(1, least(_days, 365)))
  GROUP BY e.partner_id, p.name, e.event_type;
END $$;
REVOKE ALL ON FUNCTION public.pn_event_stats(integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn_event_stats(integer) TO authenticated;