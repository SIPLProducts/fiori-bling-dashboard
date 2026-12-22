# Profit Center Wise Sales

## Requested result
Keep the screen named **Profit Center Wise Sales** and its existing design. Its dashboard and profit-center visualizations must use:
- **PRCTR1** as the profit-center code and **RTEXT** as its name when populated.
- **PRCTR** and its corresponding description when PRCTR1 and RTEXT are empty.

Keep every eligible row, including fallback rows, in totals and visualizations. Group by code so matching descriptions do not merge different profit centers.

## Changes
1. Make **every chart use profit-center names**, replacing customer, material, segment, group, salesperson, industry, model and type categories in this report. Preserve the Net Sales visual style, not its unrelated category labels.
   - Show **Top 10 Profit Centers** ranked by filtered net sales.
   - Replace customer-based QTR 1–4 cards with **Top 10 Profit Centers — QTR 1/2/3/4**, using each quarter’s actual rows and the existing dynamic quarter visibility.
   - Use profit-center categories in bar charts, donuts and treemaps; use **Profit Center Contribution** for the contribution chart.
   - Show **Profit Center Sales Trend** with dates on the horizontal axis and separate named profit-center series, rather than an undifferentiated sales line. Quarterly comparison also distinguishes profit centers.
   - Replace remaining non-PC charts with meaningful PC views, such as quarterly PC comparisons and PC sales/AH comparisons, rather than relabelling customer or material values as PCs. Avoid duplicate copies of the same ranking.
   - Summary tiles remain totals of every eligible profit center; management highlights identify profit centers rather than customers or materials.
   - Chart headings, legends, tooltips and click-throughs consistently identify the resolved profit-center code/name. Long names remain readable, with full names in tooltips.
   - Apply the same PC-based visualizations to PDFs. Keep Net Sales unchanged.
2. Remove **Net Sales · Material Profit Center** from the Profit Center Wise Sales launchpad card.
3. Remove **Net Sales by material profit center** from the screen subtitle. Retain the main **Profit Center Wise Sales** heading.
4. Preserve the net-sales calculation, Top 10 limit, permissions, full-value table/Excel columns and PDF styling. Adjust card categories and labels only as required by the chosen profit-center presentation.

## Technical details
The current helper already resolves material profit centers with an original-PC fallback. The screen and launchpad apply it after original-profit-center access scoping. Preserve that order so display grouping cannot widen access.

The requested captions are in the Profit Center Wise Sales launchpad card and its report route. Build report-specific, pure profit-center aggregations from the existing filtered dataset. Do not overwrite customer/material fields to trick shared analytics into grouping by profit center. Keep date filters, net-sales arithmetic and original-PC access scoping intact. Chart limits must not truncate summary totals, detailed rows or Excel data.

This request does not require a new SAP endpoint, database change or sync change.

## Verification
- Test populated PRCTR1/RTEXT and empty PRCTR1/RTEXT falling back to PRCTR, including SERB111.
- Check filtered totals and Top 10 rankings retain fallback rows and keep distinct codes separate even when names match.
- Test quarterly PC rankings against each quarter’s rows, and PC trend series against their dated source rows. Sum all profit-center aggregates back to the unchanged filtered net-sales total.
- Verify every chart uses profit-center categories or series, not leftover customer/material/segment labels; chart clicks open matching PC rows.
- Check the screen and launchpad in the browser: both captions absent, report heading present, resolved profit-center labels visible.
- Run relevant existing tests and check for build errors; confirm Net Sales remains unchanged.
