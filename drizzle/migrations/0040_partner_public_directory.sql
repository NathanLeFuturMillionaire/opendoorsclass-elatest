CREATE OR REPLACE FUNCTION public.pn_public_directory(_filters jsonb DEFAULT '{}') RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path=public AS $$
DECLARE result jsonb; lim integer:=20; pg integer:=0; lat double precision; lng double precision;
BEGIN
 lim:=LEAST(20,GREATEST(1,COALESCE((_filters->>'limit')::integer,20))); pg:=LEAST(100000,GREATEST(0,COALESCE((_filters->>'page')::integer,0)));
 lat:=(_filters->>'latitude')::double precision; lng:=(_filters->>'longitude')::double precision;
 IF (lat IS NULL)<>(lng IS NULL) OR lat NOT BETWEEN -90 AND 90 OR lng NOT BETWEEN -180 AND 180 THEN RAISE EXCEPTION 'Coordonnées invalides'; END IF;
 WITH eligible AS (
 SELECT p.*, CASE WHEN lat IS NOT NULL AND p.details->>'latitude' IS NOT NULL AND p.details->>'longitude' IS NOT NULL THEN 6371*2*asin(sqrt(LEAST(1,power(sin(radians((p.details->>'latitude')::double precision-lat)/2),2)+cos(radians(lat))*cos(radians((p.details->>'latitude')::double precision))*power(sin(radians((p.details->>'longitude')::double precision-lng)/2),2)))) ELSE NULL END AS distance_km
 FROM public.partners p WHERE p.status='active' AND p.public_visible AND p.archived_at IS NULL
 AND (COALESCE(_filters->>'slug','')='' OR p.slug=_filters->>'slug')
 AND (NOT COALESCE((_filters->>'featured')::boolean,false) OR p.featured)
 AND (NOT COALESCE((_filters->>'verified')::boolean,false) OR p.verified)
 AND (COALESCE(_filters->>'search','')='' OR concat_ws(' ',p.name,p.commercial_name,p.country,p.city,p.details->>'neighborhood',p.details->>'languages',p.details->>'training') ILIKE '%'||left(_filters->>'search',100)||'%')
 AND (COALESCE(_filters->>'country','')='' OR p.country ILIKE '%'||left(_filters->>'country',100)||'%')
 AND (COALESCE(_filters->>'city','')='' OR p.city ILIKE '%'||left(_filters->>'city',100)||'%')
 AND (COALESCE(_filters->>'neighborhood','')='' OR p.details->>'neighborhood' ILIKE '%'||left(_filters->>'neighborhood',100)||'%')
 AND (COALESCE(_filters->>'language','')='' OR p.details->>'languages' ILIKE '%'||left(_filters->>'language',100)||'%')
 AND (COALESCE(_filters->>'mode','')='' OR COALESCE((p.details->>(_filters->>'mode'))::boolean,false))
 AND (COALESCE(_filters->>'category','')='' OR EXISTS(SELECT 1 FROM public.partner_category_assignments a JOIN public.partner_categories c ON c.id=a.category_id WHERE a.partner_id=p.id AND c.is_active AND (c.id::text=_filters->>'category' OR c.group_name=_filters->>'category')))
 ), chosen AS (SELECT * FROM eligible ORDER BY distance_km NULLS LAST,sort_order,name,id LIMIT lim OFFSET pg*lim)
 SELECT jsonb_build_object('total',(SELECT count(*) FROM eligible),'rows',COALESCE(jsonb_agg(jsonb_build_object(
 'id',id,'slug',slug,'name',name,'commercial_name',commercial_name,'short_description',short_description,'description',description,'country',country,'city',city,'verified',verified,'featured',featured,'logo_path',logo_path,'cover_path',cover_path,'distance_km',distance_km,
 'details',jsonb_build_object('email',details->>'email','phone',details->>'phone','whatsapp',details->>'whatsapp','website',details->>'website','facebook',details->>'facebook','instagram',details->>'instagram','linkedin',details->>'linkedin','address',details->>'address','neighborhood',details->>'neighborhood','latitude',details->'latitude','longitude',details->'longitude','languages',details->>'languages','training',details->>'training','services',details->>'services','hours',details->>'hours','online',COALESCE(details->'online','false'),'in_person',COALESCE(details->'in_person','false')),
 'categories',(SELECT COALESCE(jsonb_agg(jsonb_build_object('id',c.id,'name',c.name,'group_name',c.group_name)),'[]') FROM public.partner_category_assignments a JOIN public.partner_categories c ON c.id=a.category_id WHERE a.partner_id=chosen.id AND c.is_active)
 ) ORDER BY distance_km NULLS LAST,sort_order,name,id),'[]')) INTO result FROM chosen;
 RETURN result;
END $$;
REVOKE ALL ON FUNCTION public.pn_public_directory(jsonb) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn_public_directory(jsonb) TO anon,authenticated,service_role;
CREATE OR REPLACE FUNCTION public.pn_public_categories() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=public AS $$ SELECT COALESCE(jsonb_agg(jsonb_build_object('id',id,'name',name,'group_name',group_name) ORDER BY group_name,name),'[]') FROM public.partner_categories WHERE is_active $$;
REVOKE ALL ON FUNCTION public.pn_public_categories() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.pn_public_categories() TO anon,authenticated,service_role;