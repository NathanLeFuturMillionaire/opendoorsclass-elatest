CREATE OR REPLACE FUNCTION public.pn_public_directory_v2(_filters jsonb DEFAULT '{}') RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE r jsonb; rows jsonb;
BEGIN
 IF jsonb_typeof(_filters)<>'object' OR octet_length(_filters::text)>3000 THEN RAISE EXCEPTION 'Filtres invalides'; END IF;
 IF COALESCE(_filters->>'mode','') NOT IN ('','online','in_person','at_home','in_company') THEN RAISE EXCEPTION 'Mode de formation invalide'; END IF;
 IF length(COALESCE(_filters->>'slug',''))>200 THEN RAISE EXCEPTION 'Adresse de fiche invalide'; END IF;
 r:=public.pn_public_directory(_filters);
 SELECT COALESCE(jsonb_agg(jsonb_set(v,'{details}',(v->'details') || jsonb_build_object('at_home',COALESCE(p.details->'at_home','false'::jsonb),'in_company',COALESCE(p.details->'in_company','false'::jsonb)) || CASE WHEN COALESCE(_filters->>'slug','')<>'' THEN jsonb_build_object('required_documents',p.details->>'required_documents','enrollment_steps',p.details->>'enrollment_steps','monthly_fee',p.details->>'monthly_fee','registration_fee',p.details->>'registration_fee','fees_note',p.details->>'fees_note') ELSE '{}'::jsonb END) || jsonb_build_object('gallery_paths',CASE WHEN COALESCE(_filters->>'slug','')<>'' THEN (SELECT COALESCE(jsonb_agg(g.path),'[]') FROM (SELECT value AS path FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(p.details->'gallery_paths')='array' THEN p.details->'gallery_paths' ELSE '[]' END) WHERE value LIKE p.id::text||'/%' LIMIT 12) g) ELSE '[]'::jsonb END)),'[]') INTO rows FROM jsonb_array_elements(r->'rows') v JOIN public.partners p ON p.id=(v->>'id')::uuid WHERE p.status='active' AND p.public_visible AND p.archived_at IS NULL;
 RETURN jsonb_set(r,'{rows}',rows);
END $$;
REVOKE ALL ON FUNCTION public.pn_public_directory_v2(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn_public_directory_v2(jsonb) TO anon,authenticated,service_role;