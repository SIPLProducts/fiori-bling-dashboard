# Remove Unassigned from Profit Center Wise Sales cards

## Scope
Remove Unassigned entries from every visualization card in Profit Center Wise Sales, including Sales by Product Group and Sales by Location shown in the screenshot. Apply the same display rule to PDF cards.

Keep summary sales totals, detailed table records, Excel/CSV data, filters, SAP data and the original Net Sales screen unchanged. Preserve PRCTR1/RTEXT with the existing PRCTR fallback.

## Changes
1. Add a report-specific display rule for blank or Unassigned category labels and profit-center contributions. Apply it consistently to card lists, stacked bars, donuts, legends, tooltips, rankings and highlights.
2. Filter hidden entries before selecting Top 10 items so valid categories can fill the available ranking positions. Keep valid category names and profit-center names, codes and values visible.
3. When a card has no named entries left, retain its heading and show a clear empty message rather than an Unassigned entry. Do not discard source records or subtract their amounts from report totals.
4. Keep PDF cards consistent with the screen without changing the detailed table or Excel/CSV downloads.

## Technical details
The current `pcCategorySales` helper creates an Unassigned category when its display name is empty and an Unassigned contribution when both profit-center name and code are empty. `PcSalesVisualizations` uses these grouped results across the cards. Add a pure display-filter helper at this boundary, leaving full-data aggregation and shared report calculations intact.

## Verification
- Add tests for blank, whitespace-only and explicit Unassigned labels, valid code-only profit centers, PRCTR fallback, mixed named/unnamed categories and Top 10 selection after display filtering.
- Confirm underlying sales totals and detail records remain unchanged.
- Check Product Group, Location and other cards in the running report, including an all-hidden card.
- Verify PDF cards contain no Unassigned entries and the original Net Sales screen remains unchanged.
