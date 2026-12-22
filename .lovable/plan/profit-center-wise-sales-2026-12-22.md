# Profit Center Wise Sales

## Goal
Add a separate **Profit Center Wise Sales** screen under **Sales & Distribution**, using the existing Net Sales SAP API and matching the Net Sales screen design. Keep the existing Net Sales screen unchanged.

## Profit-center rules
- **PRCTR1 → Material Profit Center**.
- **RTEXT → Material Profit Centre Name**.
- When PRCTR1 is populated, group the row under PRCTR1 and display RTEXT as its name.
- When PRCTR1 is empty, RTEXT is also empty as confirmed by you. Use **PRCTR** instead, with its corresponding original profit-center description. For example, an empty PRCTR1/RTEXT with PRCTR `SERB111` belongs to `SERB111`.
- Group by code, not description, so identical descriptions do not merge different profit centers. If a description is unavailable, display the code rather than dropping the row.
- Preserve every eligible sales row and the existing Net Sales monetary calculation. Changing profit-center grouping must not change the underlying sales total.

## Screen and launchpad
1. Add the report and its launchpad tile to Sales & Distribution with the exact title **Profit Center Wise Sales**.
2. Reuse the Net Sales layout, radiant card colors, charts, summary tiles, filters, quarterly cards, theme behavior, and export appearance.
3. Use the resolved material profit center for this report's profit-center filter, grouping, labels, and drilldowns. Show code and name in the filter.
4. Include **Top 10 Material Profit Centers**, ranked by filtered Net Sales. Keep all profit centers in overall totals and detailed data; Top 10 limits only the chart.
5. Show separate **Material Profit Center** and **Material Profit Centre Name** columns in the detailed table and Excel, including the resolved fallback values.
6. Default to the current April–March financial year, retaining explicit shared/date selections. Data changes only through Refresh/Sync, with the same SAP sync as Net Sales—not a separate SAP endpoint or schedule.
7. Give this report its own screen permission and per-user Table Access entry. Table Access No hides the detailed table and Excel, while leaving permitted charts and PDF available. Preserve existing row-level visibility and assigned-user restrictions before grouping; material PC fallback must not widen access.
8. Use this screen's name in exports: `Profit Center Wise Sales_DD-MM-YYYY`, dated in IST. PDF contains dashboard cards, not the detailed table or filter controls.

## Technical implementation
- Existing code maps PRCTR first into `profit_ctr`, and the separate material fields currently read older `MAT_PRCTR` aliases. The database already has `material_profit_ctr`, `material_profit_ctr_name`, and `raw` columns.
- Extend the material-field mapper to prioritize PRCTR1/RTEXT while retaining compatible aliases. Do not repurpose `profit_ctr` or `profit_ctr_name`, since existing reports and access rules depend on them.
- Backfill the existing material columns from stored raw SAP fields so existing synced data can populate the new report without requiring another SAP call. Preserve original profit-center fields and snapshot identity.
- Extend the shared complete paginated sales dataset to include the material fields. Version the shared query key when its row shape changes, and keep refresh-on-click behavior.
- Extract a pure profit-center resolver and use a report-specific view of the shared dashboard so Net Sales keeps its current grouping, title, permissions, and export behavior. Keep original access keys separate from display/grouping keys.
- Add `/reports/sd/pc-wise-sales`, the shared screen registry entry, launchpad integration, and an additive tile/admin-permission migration. Other roles receive access through the existing permission controls.
- Mirror Cloud migration changes in timestamped `supabase/migrations` for self-hosted deployment. No new sales table or SAP API setting is needed.

## Verification
- Test PRCTR1/RTEXT priority when original PRCTR differs.
- Test empty PRCTR1/RTEXT falling back to PRCTR, including `SERB111`.
- Test missing descriptions, separate codes with identical names, and unchanged full sales totals.
- Test Top 10 ranking after filtering without truncating totals or table/Excel data.
- Test that original user-access restrictions still apply before material-PC grouping.
- Check the new screen and launchpad with populated data; verify filters, drilldowns, Refresh/Sync, and Yes/No Table Access.
- Download Excel and PDF to check resolved fields, screen title, filenames, and readable chart labels.
- Recheck Net Sales for unchanged grouping, values, layout, permissions, and exports. Resolve build errors and run the relevant tests before completion.
