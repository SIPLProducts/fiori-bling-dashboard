# Per-user Table Access for report screens

## Agreed behavior
- Add a **Table Access** setting to User Management for each report screen, with **Yes** and **No** choices.
- Administrators can choose it while creating a user and change it later through Edit user.
- Existing users default to **Yes**, so no current table or Excel button disappears after deployment.
- **No** hides that screen's detailed table card and its Excel download button. Summary cards, charts, filters, PDF downloads and the screen itself remain available.
- **Yes** does not grant a screen: the existing role-based screen permission still decides whether the user can open it.
- Cover report screens only. Tables Master and Administration screens keep their existing access behavior.

## User Management
1. Add a **Table Access** area inside the existing Access section of the Create/Edit user dialog.
2. Provide repeatable rows containing **Screen Name** and **Table Access** dropdowns, with add/remove controls and no duplicate screen selections.
3. Leave unlisted screens at the default **Yes**. Editing loads the user's saved restrictions; changing a restriction to **Yes** removes it.
4. Save the selections with the user's other details and refresh the user list after a successful save.

## Report behavior
Use one shared access check keyed by the existing screen permission key. Apply it to the detailed table cards and their Excel controls in:
- Sales & Distribution: Net Sales, Dispatches, Sales In Transit, Order Book and Open Sales Orders.
- Purchase: Purchase Register, Purchase Orders List and Open Purchase Orders.
- Financial Accounting: Cash Flow and TBN, including the Full ZTBN Table button and direct table route.
- Inventory: Current Stock, Month Wise Stock and Inventory Aging.
- Production Planning: Daily Production Report.
- Keep the report-screen settings available for the existing coming-soon screens so their future detailed tables can use the same rule.

Guard direct detailed-table routes with the same setting where applicable, including the Net Sales drill-down and Full ZTBN Table. Do not hide chart drill-down dialogs or summary visualizations that are not the detailed table card. Do not change report queries, totals, filters, plant/profit-centre restrictions, table columns or export formatting.

## Technical details
1. Add a `public.user_table_access` migration with `user_id`, `screen_key`, `allowed`, timestamps and a composite key on user + screen. Store only explicit **No** rows; a missing row means **Yes**. Cascade deletion when the profile is deleted.
2. Enable row-level security: users may read their own settings; only Sharvi Admin or users with User Management access may read and change settings for other users. Users cannot write their own settings.
3. Mirror the migration in timestamped `supabase/migrations` for self-hosted deployment and regenerate database types through the platform.
4. Extend the shared access snapshot and launchpad data with the current user's denied table screens. Add a small `hasTableAccess` helper/hook that defaults missing settings to allowed and does not flash a restricted table while access is loading.
5. Extend the user form types and admin reads/writes to load and save each user's denied screens. Keep role and screen-permission logic unchanged.
6. Pass or derive the existing screen key in each report route/component and conditionally render the detailed table section. Because the Excel buttons are inside those sections on the affected reports, hiding the section also removes Excel; conditionally hide any separate table/Excel entry point as well.
7. Add focused tests for default-Yes behavior, explicit No, screen independence and form normalization. This is a visibility feature; the reports still need their existing data for cards and charts, so their data queries remain unchanged.

## Verification
- Unit-test the shared access/helper and form normalization rules.
- Create or edit a test user with Table Access **No** for one report and **Yes** for another; confirm the No report keeps its cards/charts but loses its detailed table and Excel, while the Yes report remains unchanged.
- Confirm direct Net Sales drill-down and Full ZTBN Table URLs honor their settings.
- Confirm an existing user with no saved settings still sees every current detailed table and Excel button.
- Confirm Tables Master, Administration, PDF output, table values and Excel contents are unchanged for users with access.
- Check the create/edit dialog at the current desktop viewport and a narrow viewport, then confirm clean build checks.

## Deployment
Apply the database migration and deploy the updated frontend. No SAP middleware, scheduler or sync changes are required.
