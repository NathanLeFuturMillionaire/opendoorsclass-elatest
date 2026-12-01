REVOKE ALL ON public.partners,public.partner_categories,public.partner_category_assignments,public.partner_user_assignments,public.partner_activity_logs FROM anon,authenticated;
GRANT SELECT,INSERT,UPDATE ON public.partners,public.partner_categories,public.partner_user_assignments TO authenticated;
GRANT SELECT,INSERT,DELETE ON public.partner_category_assignments TO authenticated;
GRANT SELECT ON public.partner_activity_logs TO authenticated;
REVOKE UPDATE,DELETE,TRUNCATE ON public.partner_activity_logs FROM service_role;
GRANT SELECT,INSERT ON public.partner_activity_logs TO service_role;