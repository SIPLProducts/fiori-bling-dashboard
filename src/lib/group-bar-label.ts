/** Display-only rounding in the chart's unit; never change the source amounts. */
export function groupBarLabel(value: number): string {
  return Math.round(value).toLocaleString("en-IN", { maximumFractionDigits: 0 });
}