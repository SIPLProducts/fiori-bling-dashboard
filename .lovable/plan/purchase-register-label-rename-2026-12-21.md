# Purchase Register label rename

Rename **Monthly Expenditure** to **Monthly purchase value** on the Purchase Register screen and its PDF capture.

## Changes
- Update the chart heading in `src/components/purchase-register-dashboard.tsx`.
- Update the matching card-color key to preserve its existing amber appearance.
- Leave Purchase Orders List and all chart data, calculations, filters and layout unchanged.

## Verification
- Check the updated heading on Purchase Register and confirm its card color is unchanged.
- Confirm the old heading is absent from Purchase Register and the new heading appears in its PDF.
- Check for build errors after the change.
