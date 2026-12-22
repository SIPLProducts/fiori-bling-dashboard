# Vertical bar label rounding and Profit Center Wise Sales loading fix

## Goals
- Round the values displayed above vertical bars to whole numbers, while tooltips retain decimal precision.
- Fix the Profit Center Wise Sales error: “Unable to load sales data — canceling statement due to statement timeout.”

## Bar labels
1. Apply whole-number formatting to existing labels above vertical bars across Sales & Distribution, Purchase, Inventory, Financial Accounting and Production Planning, including PDF charts.
2. Use the established .50-up rule in each chart's current display unit: 142.49 → 142, 142.50 → 143, 142.99 → 143. Keep tooltips decimal-valued (for example 142.99), not rounded to the bar label. Do not add labels to charts that currently have none.
3. Keep bar shapes and corners exactly as they are. Preserve widths, heights, colors, gradients, underlying values and click behavior. Leave horizontal bars, donuts and lines unchanged.

## Loading investigation and fix
### Confirmed evidence
- The supplied screenshot reports a database statement timeout.
- Both reports use the shared active-sales loader, which fetches ordered pages and checks the dataset before and after loading.
- Existing indexes do not cover the active-row filter together with `posting_date, id` ordering.
- A measured late-page query scanned 38,571 active rows, sorted them using temporary disk space, and took about 1.74 seconds even with only five selected columns. This demonstrates unnecessary work, but does not alone establish which request timed out for the user.
- Current database metrics show low connection usage and no recent resource-exhaustion alert.

### Work
1. Reproduce the failure through the signed-in report and identify whether the count, marker or page request times out. Measure the full selected-column query and representative early/late pages with the user's access restrictions intact.
2. Add a targeted partial index for active rows ordered by posting date and id, if the measured plan confirms it removes repeated sorting. Mirror the migration for self-hosted deployment. Recheck the same queries after the index.
3. If paging remains expensive, replace deep-offset reads with deterministic cursor paging on posting date and id, handling null dates explicitly. Preserve complete dataset loading, unique-row checks and snapshot consistency; never accept partial data as a successful report.
4. Keep the shared stable dataset across navigation and refresh only on explicit Refresh/Sync. Preserve original-profit-center access checks before material-profit-center display grouping, PRCTR1/RTEXT with PRCTR fallback, and card-only hiding of Unassigned.
5. Retain a useful Retry action and readable loading/error states. Do not merely increase timeouts or remove access checks.

## Verification
- Exercise live-data Profit Center Wise Sales loading, Retry, navigation from Net Sales and explicit Refresh. Confirm complete row counts and unchanged sales totals.
- Add or update focused paging tests if the loader changes, covering completeness, null dates, duplicate dates, failures and changing snapshots.
- Inspect standalone, grouped and stacked vertical columns, missing/zero stack segments and negative values across modules at desktop and phone sizes.
- Test bar-top rounding below, at and above .50, and confirm tooltip decimals, bar heights, totals, tables and Excel values are unchanged. Apply the same whole-number bar-top labels in PDFs.
- Download and inspect representative PDFs for whole-number bar-top labels, unchanged shapes and decimal tooltip values on the corresponding screen.
- Run relevant tests and verify the latest app checks are clean.

## Technical scope
Shared numeric label formatter plus the affected chart label renderers; the shared sales-loading path and a narrowly targeted database migration if confirmed by query plans. No bar-shape, SAP payload, business calculation, report permission or data-deletion changes.
