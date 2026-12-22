# Profit Center Wise Sales

## Requested result
Keep the screen named **Profit Center Wise Sales** and its existing design. Its dashboard and profit-center visualizations must use:
- **PRCTR1** as the profit-center code and **RTEXT** as its name when populated.
- **PRCTR** and its corresponding description when PRCTR1 and RTEXT are empty.

Keep every eligible row, including fallback rows, in totals and visualizations. Group by code so matching descriptions do not merge different profit centers.

## Changes
1. Verify the existing resolved profit-center grouping is used consistently by the screen filters, Top 10 profit-center chart, launchpad rankings and drilldowns. Correct any inconsistent path found without changing the Net Sales screen.
2. Remove **Net Sales · Material Profit Center** from the Profit Center Wise Sales launchpad card.
3. Remove **Net Sales by material profit center** from the screen subtitle. Retain the main **Profit Center Wise Sales** heading.
4. Keep the existing cards, net-sales calculation, Top 10 ranking, permissions, table/Excel columns and PDF design unchanged.

## Technical details
The current helper already resolves material profit centers with an original-PC fallback. The screen and launchpad apply it after original-profit-center access scoping. Preserve that order so display grouping cannot widen access.

The requested captions are in the Profit Center Wise Sales launchpad card and its report route. This request does not require a new SAP endpoint, database change or sync change.

## Verification
- Test populated PRCTR1/RTEXT and empty PRCTR1/RTEXT falling back to PRCTR, including SERB111.
- Check filtered totals and Top 10 rankings retain fallback rows.
- Check the screen and launchpad in the browser: both captions absent, report heading present, resolved profit-center labels visible.
- Run relevant existing tests and check for build errors; confirm Net Sales remains unchanged.
