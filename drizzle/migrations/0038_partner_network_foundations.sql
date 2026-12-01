CREATE OR REPLACE FUNCTION public.pn_is_staff(_uid uuid) RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT public.has_role(_uid,'owner') OR public.has_role(_uid,'admin') $$;
REVOKE ALL ON FUNCTION public.pn_is_staff(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn_is_staff(uuid) TO authenticated,service_role;
CREATE TABLE public.partners (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL CHECK(length(name) BETWEEN 2 AND 180), slug text NOT NULL UNIQUE CHECK(slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$'), commercial_name text NOT NULL DEFAULT '', short_description text NOT NULL DEFAULT '', description text NOT NULL DEFAULT '', country text NOT NULL DEFAULT '', city text NOT NULL DEFAULT '', status text NOT NULL DEFAULT 'draft' CHECK(status IN ('draft','application_received','under_review','approved','active','suspended','rejected','terminated')), partnership_model text NOT NULL DEFAULT 'educational' CHECK(partnership_model IN ('referral','educational','institutional','distribution','strategic')), details jsonb NOT NULL DEFAULT '{}' CHECK(jsonb_typeof(details)='object'), internal_notes text NOT NULL DEFAULT '', joined_on date, logo_path text, cover_path text, public_visible boolean NOT NULL DEFAULT false, featured boolean NOT NULL DEFAULT false, sort_order integer NOT NULL DEFAULT 0, verification jsonb NOT NULL DEFAULT '{}', verified boolean NOT NULL DEFAULT false, verified_by uuid, verified_at timestamptz, archived_at timestamptz, version integer NOT NULL DEFAULT 1, created_by uuid, updated_by uuid, created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now()
);
GRANT SELECT,INSERT,UPDATE ON public.partners TO authenticated; GRANT ALL ON public.partners TO service_role;
ALTER TABLE public.partners ENABLE ROW LEVEL SECURITY;
CREATE POLICY pn_staff_read ON public.partners FOR SELECT TO authenticated USING(public.pn_is_staff(auth.uid()));
CREATE POLICY pn_staff_insert ON public.partners FOR INSERT TO authenticated WITH CHECK(public.pn_is_staff(auth.uid()));
CREATE POLICY pn_staff_update ON public.partners FOR UPDATE TO authenticated USING(public.pn_is_staff(auth.uid())) WITH CHECK(public.pn_is_staff(auth.uid()));
CREATE TABLE public.partner_categories (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), name text NOT NULL CHECK(length(name) BETWEEN 2 AND 100), group_name text NOT NULL, is_active boolean NOT NULL DEFAULT true, created_at timestamptz NOT NULL DEFAULT now(), UNIQUE(name,group_name));
GRANT SELECT,INSERT,UPDATE ON public.partner_categories TO authenticated; GRANT ALL ON public.partner_categories TO service_role;
ALTER TABLE public.partner_categories ENABLE ROW LEVEL SECURITY;
CREATE POLICY pn_category_staff ON public.partner_categories FOR ALL TO authenticated USING(public.pn_is_staff(auth.uid())) WITH CHECK(public.pn_is_staff(auth.uid()));
INSERT INTO public.partner_categories(name,group_name) VALUES ('Anglais','Centres de langues'),('Français','Centres de langues'),('Espagnol','Centres de langues'),('Allemand','Centres de langues'),('Chinois','Centres de langues'),('Autres langues','Centres de langues'),('Préparation BAC','Préparation aux examens'),('Préparation BEPC','Préparation aux examens'),('Autres examens','Préparation aux examens'),('École primaire','Établissements éducatifs'),('École secondaire','Établissements éducatifs'),('Collège','Établissements éducatifs'),('Université','Établissements éducatifs'),('Centre de formation professionnelle','Établissements éducatifs'),('Entreprise','Entreprises et organisations'),('ONG','Entreprises et organisations'),('Association','Entreprises et organisations'),('Fondation','Entreprises et organisations'),('Organisation professionnelle','Entreprises et organisations');
CREATE TABLE public.partner_category_assignments (partner_id uuid NOT NULL REFERENCES public.partners(id),category_id uuid NOT NULL REFERENCES public.partner_categories(id),PRIMARY KEY(partner_id,category_id));
GRANT SELECT,INSERT,DELETE ON public.partner_category_assignments TO authenticated; GRANT ALL ON public.partner_category_assignments TO service_role;
ALTER TABLE public.partner_category_assignments ENABLE ROW LEVEL SECURITY;
CREATE POLICY pn_category_assignment_staff ON public.partner_category_assignments FOR ALL TO authenticated USING(public.pn_is_staff(auth.uid())) WITH CHECK(public.pn_is_staff(auth.uid()));
CREATE TABLE public.partner_user_assignments (partner_id uuid NOT NULL REFERENCES public.partners(id),user_id uuid NOT NULL,access_kind text NOT NULL CHECK(access_kind IN ('manager','partner')),portal_enabled boolean NOT NULL DEFAULT false,created_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(partner_id,user_id));
GRANT SELECT,INSERT,UPDATE ON public.partner_user_assignments TO authenticated; GRANT ALL ON public.partner_user_assignments TO service_role;
ALTER TABLE public.partner_user_assignments ENABLE ROW LEVEL SECURITY;
CREATE POLICY pn_assignment_staff ON public.partner_user_assignments FOR ALL TO authenticated USING(public.pn_is_staff(auth.uid())) WITH CHECK(public.pn_is_staff(auth.uid()));
COMMENT ON TABLE public.partner_user_assignments IS 'Reserved for future scoped portal access. Assignments do not currently grant access.';
CREATE TABLE public.partner_activity_logs (id uuid PRIMARY KEY DEFAULT gen_random_uuid(),partner_id uuid REFERENCES public.partners(id),entity_type text NOT NULL,entity_id text NOT NULL,action text NOT NULL,actor_id uuid,old_value jsonb,new_value jsonb,created_at timestamptz NOT NULL DEFAULT now());
GRANT SELECT ON public.partner_activity_logs TO authenticated; GRANT SELECT,INSERT ON public.partner_activity_logs TO service_role;
ALTER TABLE public.partner_activity_logs ENABLE ROW LEVEL SECURITY;
CREATE POLICY pn_log_staff_read ON public.partner_activity_logs FOR SELECT TO authenticated USING(public.pn_is_staff(auth.uid()));
CREATE INDEX pn_partner_filters ON public.partners(status,country,city) WHERE archived_at IS NULL;
CREATE INDEX pn_log_partner_date ON public.partner_activity_logs(partner_id,created_at DESC);
CREATE OR REPLACE FUNCTION public.pn_partner_guard() RETURNS trigger LANGUAGE plpgsql SET search_path=public AS $$
BEGIN
 IF auth.uid() IS NOT NULL AND NOT public.pn_is_staff(auth.uid()) THEN RAISE EXCEPTION 'Accès refusé'; END IF;
 IF NEW.public_visible AND (NEW.status<>'active' OR NEW.archived_at IS NOT NULL) THEN RAISE EXCEPTION 'Seul un partenaire actif peut être présenté publiquement'; END IF;
 IF NEW.featured AND NOT NEW.public_visible THEN RAISE EXCEPTION 'Activez la présentation publique avant la mise en avant'; END IF;
 IF NEW.verified AND NOT (COALESCE((NEW.verification->>'identity')::boolean,false) AND COALESCE((NEW.verification->>'contact')::boolean,false) AND COALESCE((NEW.verification->>'address')::boolean,false) AND COALESCE((NEW.verification->>'website')::boolean,false) AND COALESCE((NEW.verification->>'documents')::boolean,false)) THEN RAISE EXCEPTION 'Complétez les cinq vérifications avant de confirmer le badge'; END IF;
 IF TG_OP='UPDATE' THEN
  NEW.created_by:=OLD.created_by; NEW.created_at:=OLD.created_at; NEW.version:=OLD.version+1;
  IF OLD.verified AND (NEW.name IS DISTINCT FROM OLD.name OR NEW.country IS DISTINCT FROM OLD.country OR NEW.city IS DISTINCT FROM OLD.city OR NEW.details IS DISTINCT FROM OLD.details) THEN NEW.verified:=false; END IF;
 ELSE NEW.created_by:=auth.uid(); NEW.version:=1; END IF;
 IF NEW.verified THEN
  IF TG_OP='INSERT' THEN NEW.verified_at:=now(); NEW.verified_by:=auth.uid();
  ELSIF NOT OLD.verified OR NEW.verification IS DISTINCT FROM OLD.verification THEN NEW.verified_at:=now(); NEW.verified_by:=auth.uid();
  ELSE NEW.verified_at:=OLD.verified_at; NEW.verified_by:=OLD.verified_by; END IF;
 ELSE NEW.verified_at:=null; NEW.verified_by:=null; END IF;
 NEW.updated_by:=auth.uid(); NEW.updated_at:=now(); RETURN NEW;
END $$;
CREATE TRIGGER pn_guard BEFORE INSERT OR UPDATE ON public.partners FOR EACH ROW EXECUTE FUNCTION public.pn_partner_guard();
CREATE OR REPLACE FUNCTION public.pn_audit_change() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path=public AS $$
DECLARE row_new jsonb; row_old jsonb; pid uuid; eid text;
BEGIN
 IF TG_OP<>'DELETE' THEN row_new:=to_jsonb(NEW); END IF;
 IF TG_OP<>'INSERT' THEN row_old:=to_jsonb(OLD); END IF;
 eid:=COALESCE(row_new->>'id',row_old->>'id',row_new->>'partner_id',row_old->>'partner_id');
 IF TG_TABLE_NAME='partners' THEN pid:=eid::uuid; ELSIF TG_TABLE_NAME IN ('partner_category_assignments','partner_user_assignments') THEN pid:=COALESCE(row_new->>'partner_id',row_old->>'partner_id')::uuid; END IF;
 INSERT INTO public.partner_activity_logs(partner_id,entity_type,entity_id,action,actor_id,old_value,new_value) VALUES(pid,TG_TABLE_NAME,eid,lower(TG_OP),auth.uid(),row_old,row_new);
 RETURN COALESCE(NEW,OLD);
END $$;
CREATE TRIGGER pn_audit AFTER INSERT OR UPDATE ON public.partners FOR EACH ROW EXECUTE FUNCTION public.pn_audit_change();
CREATE TRIGGER pn_categories_audit AFTER INSERT OR UPDATE ON public.partner_categories FOR EACH ROW EXECUTE FUNCTION public.pn_audit_change();
CREATE TRIGGER pn_category_links_audit AFTER INSERT OR DELETE ON public.partner_category_assignments FOR EACH ROW EXECUTE FUNCTION public.pn_audit_change();
CREATE TRIGGER pn_users_audit AFTER INSERT OR UPDATE ON public.partner_user_assignments FOR EACH ROW EXECUTE FUNCTION public.pn_audit_change();
CREATE OR REPLACE FUNCTION public.pn_save_partner(_data jsonb,_category_ids uuid[],_version integer DEFAULT 0) RETURNS uuid LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE pid uuid:=(_data->>'id')::uuid; existing public.partners; p public.partners; cid uuid;
BEGIN
 IF NOT public.pn_is_staff(auth.uid()) THEN RAISE EXCEPTION 'Accès refusé'; END IF;
 SELECT * INTO existing FROM public.partners WHERE id=pid FOR UPDATE;
 IF FOUND AND existing.version<>_version THEN RAISE EXCEPTION 'Cette fiche a changé. Rechargez avant de continuer.'; END IF;
 IF NOT FOUND AND _version<>0 THEN RAISE EXCEPTION 'Partenaire introuvable'; END IF;
 p:=jsonb_populate_record(null::public.partners,_data);
 INSERT INTO public.partners(id,name,slug,commercial_name,short_description,description,country,city,status,partnership_model,details,internal_notes,joined_on,logo_path,cover_path,public_visible,featured,sort_order,verification,verified,archived_at)
 VALUES(pid,p.name,p.slug,COALESCE(p.commercial_name,''),COALESCE(p.short_description,''),COALESCE(p.description,''),COALESCE(p.country,''),COALESCE(p.city,''),COALESCE(p.status,'draft'),COALESCE(p.partnership_model,'educational'),COALESCE(p.details,'{}'),COALESCE(p.internal_notes,''),p.joined_on,p.logo_path,p.cover_path,COALESCE(p.public_visible,false),COALESCE(p.featured,false),COALESCE(p.sort_order,0),COALESCE(p.verification,'{}'),COALESCE(p.verified,false),p.archived_at)
 ON CONFLICT(id) DO UPDATE SET name=EXCLUDED.name,slug=EXCLUDED.slug,commercial_name=EXCLUDED.commercial_name,short_description=EXCLUDED.short_description,description=EXCLUDED.description,country=EXCLUDED.country,city=EXCLUDED.city,status=EXCLUDED.status,partnership_model=EXCLUDED.partnership_model,details=EXCLUDED.details,internal_notes=EXCLUDED.internal_notes,joined_on=EXCLUDED.joined_on,logo_path=EXCLUDED.logo_path,cover_path=EXCLUDED.cover_path,public_visible=EXCLUDED.public_visible,featured=EXCLUDED.featured,sort_order=EXCLUDED.sort_order,verification=EXCLUDED.verification,verified=EXCLUDED.verified,archived_at=EXCLUDED.archived_at;
 DELETE FROM public.partner_category_assignments WHERE partner_id=pid AND NOT(category_id=ANY(_category_ids));
 FOREACH cid IN ARRAY _category_ids LOOP
  IF NOT EXISTS(SELECT 1 FROM public.partner_categories WHERE id=cid AND is_active) AND NOT EXISTS(SELECT 1 FROM public.partner_category_assignments WHERE partner_id=pid AND category_id=cid) THEN RAISE EXCEPTION 'Catégorie inactive ou introuvable'; END IF;
  INSERT INTO public.partner_category_assignments(partner_id,category_id) VALUES(pid,cid) ON CONFLICT DO NOTHING;
 END LOOP;
 RETURN pid;
END $$;
REVOKE ALL ON FUNCTION public.pn_save_partner(jsonb,uuid[],integer) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn_save_partner(jsonb,uuid[],integer) TO authenticated;
CREATE POLICY pn_media_read ON storage.objects FOR SELECT TO authenticated USING(bucket_id='partner-media' AND public.pn_is_staff(auth.uid()));
CREATE POLICY pn_media_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='partner-media' AND public.pn_is_staff(auth.uid()));
CREATE POLICY pn_media_delete ON storage.objects FOR DELETE TO authenticated USING(bucket_id='partner-media' AND public.pn_is_staff(auth.uid()));