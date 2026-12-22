# Profit Center Wise Sales: restore category cards with PC breakdowns

## Result
Restore the earlier Net Sales-style card layout in **Profit Center Wise Sales**, instead of replacing customer, material and other categories with profit-center-only charts.

Keep the original categories and show **which profit centers contribute to each category and how much**. Keep the separate Top 10 profit-center card.

## Changes
1. Restore the report’s earlier summary cards, Main Group/Business/Product Group/Location cards, Top 10 Customers, quarterly customer cards, Segment, Customer Contribution, Sales Trend, Materials, Sales Men, Industry, New/Repl, Model and Model Wise Type views. Undo only the recent PC-only visualization replacement, not the report itself or unrelated changes.
2. For **Top 10 Customers**, rank customers by their full filtered net-sales total, then split each customer’s bar by resolved profit center. Show the customer name, PC names/colors and each PC’s value. Quarterly cards use the same customer/PC breakdown for their own quarter.
3. Apply the same principle to other category cards: retain the category (material, segment, model, group, etc.) and show its profit-center contributions through stacked bars, grouped breakdowns or adjacent lists suited to that card’s existing design. Do not relabel customer/material values as profit centers.
4. Trends and quarter comparison charts retain their date axes and show named profit-center series. Summary tiles retain all filtered data, independent of chart Top 10 limits.
5. Tooltips show the full category name, **Profit Center Name**, **Profit Center Code** and the exact value of the hovered PC contribution. Customer charts explicitly show **Customer Name**, profit-center name/code and value. Other charts show their own category instead of a misleading customer label; include customer detail only where an individual customer is represented.
6. Use consistent PC colors across cards, wrapped readable labels and clear legends. Keep full names visible in tooltips without clipping. Clicking a category/PC contribution opens only its contributing rows, subject to existing Table Access.
7. Apply the restored layout and PC breakdowns to PDF. Preserve full-value table/Excel data, existing filters, permissions and explicit Refresh/Sync behavior.
8. Keep the two previously requested captions removed: **Net Sales · Material Profit Center** on the launchpad and **Net Sales by material profit center** on the screen. Keep the main report title and leave the original Net Sales screen unchanged.

## Technical details
- Use PRCTR1 with RTEXT when populated; fall back to PRCTR and its original description when PRCTR1/RTEXT are empty.
- Preserve original-PC access scoping before resolving display profit centers.
- Build pure category-plus-PC aggregations from the same filtered source rows. Group by customer code and PC code rather than names, retaining distinct identities with identical descriptions.
- Rank categories after full aggregation; chart limits never truncate totals, detailed rows or Excel. Keep quarter/fiscal-year boundaries and net-sales arithmetic unchanged.
- Reuse the existing shared layout through a report-specific PC-breakdown option, without changing Net Sales behavior. Retain the report-specific sequential PDF capture improvement.
- No SAP endpoint, database, migration or sync change is needed. Do not perform a whole-project history rollback.

## Verification
- Test customer/PC and material/PC contributions against source rows, including PRCTR fallback, identical names, negative values and multiple PCs per customer.
- Check every category’s PC contributions sum to its displayed total; quarterly breakdowns use the correct quarter and fiscal year.
- Browser-check restored card names, readable PC breakdowns, tooltip category/PC/value details, filters, Reset and exact contribution drilldowns.
- Verify PDF/Excel downloads, table-denied behavior, launchpad caption removal and unchanged Net Sales cards.
- Check desktop/phone visibility, run focused tests and fix all build errors. Report any real-data checks that cannot be completed.
