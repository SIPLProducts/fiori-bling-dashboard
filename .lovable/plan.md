# Round group bar-top labels

## Agreed display rule
Show whole numbers above bars in Main Group, Business, Product Group and Location charts.

| Actual chart value | Bar-top label |
| --- | --- |
| 14.30 | 14 |
| 14.49 | 14 |
| 14.50 | 15 |
| 14.70 | 15 |

Only labels change. Preserve actual amounts, bar heights, division splits, colors, tooltip precision, totals, tables and Excel values. PDFs use the same rounded chart labels.

## Scope
Apply to the existing group bar charts in Net Sales, Dispatches, Open Sales Orders, Order Book, SIT, Purchase Register, Purchase Orders List, Open Purchase Orders and Month Wise Stock. Do not add missing cards or change other charts, treemap labels or axis labels.

## Implementation order
1. Add a small shared whole-number label formatter using the agreed .50-up rule.
2. Apply it to the shared stacked group chart's bar-top totals.
3. Apply it to Net Sales' separate Main Group bar-label renderer, converting its rupee source to the existing crore display unit before rounding.
4. Verify the updated labels on screen and in a freshly downloaded PDF, including screen-size readability.

## Technical details
- The shared `OrderBookSubGroupChart` currently formats bar-top totals with `toFixed(2)`.
- Net Sales' `MainGroupBars` has a separate custom `renderBarLabel` using `compact`; update only that label path.
- Keep formatter input separate from the chart dataset so rounding cannot alter aggregation, tooltip amounts or bar geometry.
- No database, SAP sync or permission changes.

## Verification
- Unit tests for 14.30, 14.49, 14.50 and 14.70, plus zero and a value below one.
- Browser check of SIT and another shared-chart report, plus Net Sales when its data is available.
- Inspect a downloaded PDF with rendered report cards, not loading placeholders.
- Confirm build checks are clean; report any checks blocked by unavailable report data.
