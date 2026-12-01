CREATE TABLE public.partner_review_links (
 partner_id uuid PRIMARY KEY REFERENCES public.partners(id), code text NOT NULL UNIQUE DEFAULT substr(replace(gen_random_uuid()::text,'-',''),1,12) CHECK(code ~ '^[a-f0-9]{12}$'), created_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT ON public.partner_review_links TO authenticated;
GRANT ALL ON public.partner_review_links TO service_role;
ALTER TABLE public.partner_review_links ENABLE ROW LEVEL SECURITY;
CREATE POLICY pn_review_link_staff ON public.partner_review_links FOR SELECT TO authenticated USING(public.pn_is_staff(auth.uid()));
CREATE TABLE public.partner_reviews (
 id uuid PRIMARY KEY, partner_id uuid NOT NULL REFERENCES public.partners(id), display_name text NOT NULL CHECK(length(display_name) BETWEEN 2 AND 80), rating smallint NOT NULL CHECK(rating BETWEEN 1 AND 5), comment text NOT NULL CHECK(length(comment) BETWEEN 10 AND 2000), would_recommend boolean NOT NULL, consent boolean NOT NULL CHECK(consent), photo_path text NOT NULL, photo_hash text NOT NULL CHECK(photo_hash ~ '^[a-f0-9]{64}$'), visitor_hash text NOT NULL CHECK(visitor_hash ~ '^[a-f0-9]{64}$'), ip_hash text NOT NULL CHECK(ip_hash ~ '^[a-f0-9]{64}$'), status text NOT NULL DEFAULT 'uploading' CHECK(status IN ('uploading','pending','approved','rejected')), created_at timestamptz NOT NULL DEFAULT now(), moderated_at timestamptz, moderated_by uuid, UNIQUE(partner_id,visitor_hash), CHECK(photo_path=partner_id::text||'/'||id::text)
);
GRANT SELECT ON public.partner_reviews TO authenticated;
GRANT ALL ON public.partner_reviews TO service_role;
ALTER TABLE public.partner_reviews ENABLE ROW LEVEL SECURITY;
CREATE POLICY pn_review_staff_read ON public.partner_reviews FOR SELECT TO authenticated USING(public.pn_is_staff(auth.uid()));
CREATE INDEX pn_reviews_public ON public.partner_reviews(partner_id,status,created_at DESC);
CREATE INDEX pn_reviews_rate ON public.partner_reviews(ip_hash,created_at);
CREATE POLICY pn_review_photo_staff ON storage.objects FOR SELECT TO authenticated USING(bucket_id='partner-review-photos' AND public.pn_is_staff(auth.uid()));
CREATE FUNCTION public.pn_generate_review_link(_partner_id uuid) RETURNS text LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE c text;
BEGIN
 IF NOT public.pn_is_staff(auth.uid()) THEN RAISE EXCEPTION 'Accès refusé'; END IF;
 IF NOT EXISTS(SELECT 1 FROM public.partners WHERE id=_partner_id AND archived_at IS NULL) THEN RAISE EXCEPTION 'Partenaire indisponible'; END IF;
 INSERT INTO public.partner_review_links(partner_id) VALUES(_partner_id) ON CONFLICT(partner_id) DO NOTHING;
 SELECT code INTO c FROM public.partner_review_links WHERE partner_id=_partner_id;
 RETURN c;
END $$;
REVOKE ALL ON FUNCTION public.pn_generate_review_link(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn_generate_review_link(uuid) TO authenticated;
CREATE FUNCTION public.pn_review_context(_code text) RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 SELECT jsonb_build_object('name',p.name,'slug',p.slug) FROM public.partner_review_links l JOIN public.partners p ON p.id=l.partner_id WHERE l.code=_code AND p.status='active' AND p.public_visible AND p.archived_at IS NULL
$$;
REVOKE ALL ON FUNCTION public.pn_review_context(text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn_review_context(text) TO anon,authenticated,service_role;
CREATE FUNCTION public.pn_public_reviews(_slug text, _page integer DEFAULT 0) RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE pid uuid; r jsonb; n bigint; avg_rating numeric; rec numeric; code text;
BEGIN
 IF _page<0 OR _page>100000 OR length(_slug)>200 THEN RAISE EXCEPTION 'Recherche invalide'; END IF;
 SELECT id INTO pid FROM public.partners WHERE slug=_slug AND status='active' AND public_visible AND archived_at IS NULL;
 IF pid IS NULL THEN RETURN jsonb_build_object('total',0,'average',0,'recommendation_percent',0,'rows','[]'::jsonb,'code',null); END IF;
 SELECT l.code INTO code FROM public.partner_review_links l WHERE l.partner_id=pid;
 SELECT count(*),COALESCE(round(avg(rating),1),0),COALESCE(round(100.0*count(*) FILTER(WHERE would_recommend)/NULLIF(count(*),0)),0) INTO n,avg_rating,rec FROM public.partner_reviews WHERE partner_id=pid AND status='approved';
 SELECT COALESCE(jsonb_agg(to_jsonb(v)),'[]'::jsonb) INTO r FROM (SELECT id,display_name,rating,comment,would_recommend,created_at,photo_path FROM public.partner_reviews WHERE partner_id=pid AND status='approved' ORDER BY created_at DESC,id LIMIT 6 OFFSET _page*6) v;
 RETURN jsonb_build_object('total',n,'average',avg_rating,'recommendation_percent',rec,'rows',r,'code',code);
END $$;
REVOKE ALL ON FUNCTION public.pn_public_reviews(text,integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn_public_reviews(text,integer) TO anon,authenticated,service_role;
CREATE FUNCTION public.pn_reserve_review(_code text,_id uuid,_name text,_rating integer,_comment text,_recommend boolean,_visitor text,_ip text,_photo_hash text) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE pid uuid; existing public.partner_reviews; path text;
BEGIN
 SELECT p.id INTO pid FROM public.partner_review_links l JOIN public.partners p ON p.id=l.partner_id WHERE l.code=_code AND p.status='active' AND p.public_visible AND p.archived_at IS NULL;
 IF pid IS NULL THEN RAISE EXCEPTION 'Ce lien est indisponible'; END IF;
 PERFORM pg_advisory_xact_lock(hashtextextended(_ip,0));
 SELECT * INTO existing FROM public.partner_reviews WHERE partner_id=pid AND visitor_hash=_visitor FOR UPDATE;
 IF existing.id IS NOT NULL THEN
  IF existing.id<>_id THEN RAISE EXCEPTION 'Un avis a déjà été envoyé pour ce centre'; END IF;
  IF existing.status<>'uploading' THEN RETURN jsonb_build_object('done',true); END IF;
  IF existing.photo_hash<>_photo_hash THEN RAISE EXCEPTION 'Conservez la photo du premier envoi'; END IF;
  RETURN jsonb_build_object('done',false,'path',existing.photo_path);
 END IF;
 IF (SELECT count(*) FROM public.partner_reviews WHERE ip_hash=_ip AND created_at>now()-interval '24 hours')>=5 THEN RAISE EXCEPTION 'Trop d’envois. Réessayez demain'; END IF;
 path:=pid::text||'/'||_id::text;
 INSERT INTO public.partner_reviews(id,partner_id,display_name,rating,comment,would_recommend,consent,photo_path,photo_hash,visitor_hash,ip_hash) VALUES(_id,pid,trim(_name),_rating,trim(_comment),_recommend,true,path,_photo_hash,_visitor,_ip);
 RETURN jsonb_build_object('done',false,'path',path);
END $$;
REVOKE ALL ON FUNCTION public.pn_reserve_review(text,uuid,text,integer,text,boolean,text,text,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn_reserve_review(text,uuid,text,integer,text,boolean,text,text,text) TO service_role;
CREATE FUNCTION public.pn_finish_review(_id uuid,_visitor text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 UPDATE public.partner_reviews SET status='pending' WHERE id=_id AND visitor_hash=_visitor AND status='uploading';
END $$;
REVOKE ALL ON FUNCTION public.pn_finish_review(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn_finish_review(uuid,text) TO service_role;
CREATE FUNCTION public.pn_moderate_review(_id uuid,_status text) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE r public.partner_reviews;
BEGIN
 IF NOT public.pn_is_staff(auth.uid()) THEN RAISE EXCEPTION 'Accès refusé'; END IF;
 IF _status NOT IN ('approved','rejected') THEN RAISE EXCEPTION 'Décision invalide'; END IF;
 SELECT * INTO r FROM public.partner_reviews WHERE id=_id FOR UPDATE;
 IF r.id IS NULL OR r.status='uploading' THEN RAISE EXCEPTION 'Avis indisponible'; END IF;
 UPDATE public.partner_reviews SET status=_status,moderated_by=auth.uid(),moderated_at=now() WHERE id=_id;
 INSERT INTO public.partner_activity_logs(partner_id,entity_type,entity_id,action,actor_id,old_value,new_value) VALUES(r.partner_id,'partner_reviews',_id::text,'update',auth.uid(),jsonb_build_object('status',r.status),jsonb_build_object('status',_status));
END $$;
REVOKE ALL ON FUNCTION public.pn_moderate_review(uuid,text) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn_moderate_review(uuid,text) TO authenticated;