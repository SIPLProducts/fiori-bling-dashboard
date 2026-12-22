# Profit Center Wise Sales

## Requested result
Keep the screen named **Profit Center Wise Sales** and its existing design. Its dashboard and profit-center visualizations must use:
- **PRCTR1** as the profit-center code and **RTEXT** as its name when populated.
- **PRCTR** and its corresponding description when PRCTR1 and RTEXT are empty.

Keep every eligible row, including fallback rows, in totals and visualizations. Group by code so matching descriptions do not merge different profit centers.

## Changes
1. Make profit-center-based results clear across **every dashboard card**, not only the Top 10 chart. Confirm whether this means replacing other categories with profit centers, splitting existing category charts by profit center, or showing all cards for a selected profit center. Hold this part until the user answers. Apply the chosen presentation consistently to quarterly cards, trends, rankings and PDFs, without changing Net Sales.
2. Remove **Net Sales · Material Profit Center** from the Profit Center Wise Sales launchpad card.
3. Remove **Net Sales by material profit center** from the screen subtitle. Retain the main **Profit Center Wise Sales** heading.
4. Preserve the net-sales calculation, Top 10 limit, permissions, full-value table/Excel columns and PDF styling. Adjust card categories and labels only as required by the chosen profit-center presentation.

## Technical details
The current helper already resolves material profit centers with an original-PC fallback. The screen and launchpad apply it after original-profit-center access scoping. Preserve that order so display grouping cannot widen access.

The requested captions are in the Profit Center Wise Sales launchpad card and its report route. This request does not require a new SAP endpoint, database change or sync change.

## Verification
- Test populated PRCTR1/RTEXT and empty PRCTR1/RTEXT falling back to PRCTR, including SERB111.
- Check filtered totals and Top 10 rankings retain fallback rows.
- Check the screen and launchpad in the browser: both captions absent, report heading present, resolved profit-center labels visible.
- Run relevant existing tests and check for build errors; confirm Net Sales remains unchanged.
