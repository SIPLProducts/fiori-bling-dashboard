# Add 3 new screens (coming-soon placeholders)

## What you will see
- **Sales & Distribution → SO Ageing**: new screen and launchpad tile, showing "Coming soon" until its SAP API details are shared.
- **Production Planning → Consumption Report**: new screen and tile, "Coming soon".
- **Production Planning → Standard vs. Actual**: new screen and tile, "Coming soon".
- Each screen gets its own access permission in User Management, so admins can grant it to roles now.
- Inventory Aging stays as it is in Inventory.

## Next step after this
Share the SAP API (URL, request payload, sample response) or an Excel for each screen, and I will build its filters, tiles, charts, table, Excel and PDF like the other screens.

## Technical details
- `src/lib/screens.ts`: add `sd.so-ageing` (tile `sd_so_ageing`), `pp.consumption-report` (tile `pp_consumption_report`), `pp.standard-vs-actual` (tile `pp_standard_vs_actual`).
- Routes via the shared placeholder (`module-coming-soon.tsx`): replace the redirect in `reports/sd/so-ageing.tsx` (it currently forwards to Inventory Aging) with the placeholder; add `reports/pp/consumption-report.tsx` and `reports/pp/standard-vs-actual.tsx`.
- Migration (mirrored in `supabase/migrations`): insert tile rows for the three keys and give admin role access in `role_screens`.
