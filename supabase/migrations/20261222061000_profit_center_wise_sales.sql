-- Material profit-center fields are independent of original access-control fields.
UPDATE public.zfisales_detail
SET material_profit_ctr = COALESCE(NULLIF(btrim(raw->>'PRCTR1'), ''), NULLIF(btrim(raw->>'MAT_PRCTR'), ''), NULLIF(btrim(raw->>'PRCTR_MAT'), ''), NULLIF(btrim(raw->>'matProfitCtr'), ''), ''),
    material_profit_ctr_name = COALESCE(NULLIF(btrim(raw->>'RTEXT'), ''), NULLIF(btrim(raw->>'MAT_PRCTR_TXT'), ''), NULLIF(btrim(raw->>'MAT_PRCTR_DESP'), ''), NULLIF(btrim(raw->>'matProfitCtrName'), ''), '')
WHERE is_active_snapshot = true AND raw IS NOT NULL;
INSERT INTO public.tiles (group_key, title, subtitle, icon, kind, kpi_key, target_path, allowed_roles, sort_order, screen_key)
SELECT 'sales-distribution', 'Profit Center Wise Sales', 'Net Sales by material profit center', 'chart', 'launch', 'sd_pc_wise_sales', '/reports/sd/pc-wise-sales', ARRAY['admin','buyer','approver','viewer']::public.app_role[], 7, 'sd.pc-wise-sales'
WHERE NOT EXISTS (SELECT 1 FROM public.tiles WHERE screen_key = 'sd.pc-wise-sales');
INSERT INTO public.role_screens (role_key, screen_key)
SELECT key, 'sd.pc-wise-sales' FROM public.roles WHERE key IN ('admin','super_admin')
ON CONFLICT DO NOTHING;
