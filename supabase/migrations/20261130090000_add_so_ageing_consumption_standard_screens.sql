INSERT INTO public.tiles (group_key, title, subtitle, icon, kind, kpi_key, target_path, allowed_roles, sort_order, screen_key)
SELECT v.g, v.title, v.subtitle, 'list', 'launch', v.kpi, v.path, ARRAY['admin','buyer','approver','viewer']::public.app_role[], v.ord, v.screen
FROM (VALUES
  ('sales-distribution','SO Ageing','Sales order ageing','sd_so_ageing','/reports/sd/so-ageing',6,'sd.so-ageing'),
  ('production-planning','Consumption Report','Material consumption','pp_consumption_report','/reports/pp/consumption-report',2,'pp.consumption-report'),
  ('production-planning','Standard vs. Actual','Standard vs actual comparison','pp_standard_vs_actual','/reports/pp/standard-vs-actual',3,'pp.standard-vs-actual')
) AS v(g, title, subtitle, kpi, path, ord, screen)
WHERE NOT EXISTS (SELECT 1 FROM public.tiles t WHERE t.screen_key = v.screen);
INSERT INTO public.role_screens (role_key, screen_key)
SELECT r.key, s.k FROM public.roles r
CROSS JOIN (VALUES ('sd.so-ageing'),('pp.consumption-report'),('pp.standard-vs-actual')) AS s(k)
WHERE r.key IN ('admin','super_admin')
ON CONFLICT DO NOTHING;