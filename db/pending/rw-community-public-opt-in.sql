-- Pending: Lovable Cloud was paused when the migration was requested.
-- Apply via the migration tool after resuming Cloud, before publishing the community data endpoint.
ALTER TABLE public.rw_learners ALTER COLUMN community_visible SET DEFAULT false;
UPDATE public.rw_learners SET community_visible=false WHERE community_visible=true;
COMMENT ON COLUMN public.rw_learners.community_visible IS 'Explicit staff-confirmed learner permission for public portrait, first name + initial, level and validated reading statistics. Private by default.';
CREATE OR REPLACE FUNCTION public.rw_community_visibility_guard() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
BEGIN
 IF (TG_OP='INSERT' AND NEW.community_visible) OR (TG_OP='UPDATE' AND NEW.community_visible IS DISTINCT FROM OLD.community_visible) THEN
  IF NOT public.rw_is_staff(auth.uid()) AND coalesce(auth.role(),'')<>'service_role' THEN RAISE EXCEPTION 'Seul le personnel peut modifier la visibilité publique.'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER rw_community_visibility_guard BEFORE INSERT OR UPDATE ON public.rw_learners FOR EACH ROW EXECUTE FUNCTION public.rw_community_visibility_guard();
CREATE OR REPLACE FUNCTION public.rw_public_community() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$
 WITH approved AS (
  SELECT DISTINCT ON (s.learner_id,s.lesson_id) s.learner_id,s.lesson_id,s.score,s.reviewed_at
  FROM public.rw_submissions s JOIN public.rw_learners l ON l.id=s.learner_id
  WHERE s.status='validated' AND l.is_active AND l.community_visible
  ORDER BY s.learner_id,s.lesson_id,s.reviewed_at DESC NULLS LAST,s.id
 ), totals AS (
  SELECT a.learner_id,count(*)::int AS validated,round(avg(a.score),1) AS average,
   count(DISTINCT date_trunc('week',a.reviewed_at AT TIME ZONE 'Africa/Libreville'))::int AS active_weeks,max(a.reviewed_at) AS last_validation
  FROM approved a GROUP BY a.learner_id HAVING count(*)>=4
 ), ranked AS (
  SELECT l.id,split_part(trim(l.full_name),' ',1) || CASE WHEN position(' ' IN trim(l.full_name))>0 THEN ' ' || upper(left(regexp_replace(trim(l.full_name),'^.*\s',''),1)) || '.' ELSE '' END AS display_name,
   l.level,t.validated,t.average,t.active_weeks,
   least(100,round(100.0*t.validated/nullif((SELECT count(*) FROM public.rw_sessions),0)))::int AS progress,
   row_number() OVER(ORDER BY t.validated DESC,t.average DESC NULLS LAST,t.last_validation ASC NULLS LAST,l.id)::int AS rank
  FROM totals t JOIN public.rw_learners l ON l.id=t.learner_id
  ORDER BY t.validated DESC,t.average DESC NULLS LAST,t.last_validation ASC NULLS LAST,l.id LIMIT 7
 ) SELECT coalesce(jsonb_agg(to_jsonb(r) ORDER BY r.rank),'[]'::jsonb) FROM ranked r;
$$;
REVOKE ALL ON FUNCTION public.rw_public_community() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rw_public_community() TO anon,authenticated,service_role;
REVOKE ALL ON FUNCTION public.rw_community_visibility_guard() FROM PUBLIC;
