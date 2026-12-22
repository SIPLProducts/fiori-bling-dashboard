import type { SdLine } from "./sd-live";

type PcSalesRow = Pick<
  SdLine,
  "profitCtr" | "profitCtrName" | "postingDate" | "amount" | "quantity" | "totalAh"
>;
export type PcSalesGroup = {
  code: string;
  name: string;
  label: string;
  value: number;
  quantity: number;
  totalAh: number;
  ahSales: number;
  count: number;
};
export function pcSalesGroups(rows: readonly PcSalesRow[]): PcSalesGroup[] {
  const groups = new Map<string, PcSalesGroup>();
  for (const row of rows) {
    const code = row.profitCtr.trim();
    let group = groups.get(code);
    if (!group) {
      const name = row.profitCtrName.trim();
      group = {
        code,
        name,
        label: name ? `${name} · ${code}` : code || "Unassigned Profit Center",
        value: 0,
        quantity: 0,
        totalAh: 0,
        ahSales: 0,
        count: 0,
      };
      groups.set(code, group);
    }
    group.value += row.amount;
    group.quantity += row.quantity;
    group.count += 1;
    if (row.totalAh > 0) {
      group.totalAh += row.totalAh;
      group.ahSales += row.amount;
    }
  }
  return [...groups.values()].sort((a, b) => b.value - a.value || a.code.localeCompare(b.code));
}
function quarter(date: string) {
  const month = Number(date.slice(5, 7));
  return month >= 1 && month <= 12 ? `Q${Math.floor(((month + 8) % 12) / 3) + 1}` : "";
}
export function buildPcSalesAnalytics(rows: readonly PcSalesRow[]) {
  const groups = pcSalesGroups(rows);
  const quarters = ["Q1", "Q2", "Q3", "Q4"].flatMap((key) => {
    const subset = rows.filter((row) => quarter(row.postingDate) === key);
    return subset.length
      ? [
          {
            key,
            groups: pcSalesGroups(subset),
            total: subset.reduce((sum, r) => sum + r.amount, 0),
          },
        ]
      : [];
  });
  const months = [
    ...new Set(rows.map((r) => r.postingDate.slice(0, 7)).filter((m) => /^\d{4}-\d{2}$/.test(m))),
  ].sort();
  const monthly = months.map((month) => {
    const subset = pcSalesGroups(rows.filter((r) => r.postingDate.startsWith(month)));
    return { period: month, values: Object.fromEntries(subset.map((g) => [g.code, g.value])) };
  });
  return {
    groups,
    top10: groups.slice(0, 10),
    quarters,
    monthly,
    total: groups.reduce((s, g) => s + g.value, 0),
    totalAh: groups.reduce((s, g) => s + g.totalAh, 0),
    ahSales: groups.reduce((s, g) => s + g.ahSales, 0),
  };
}
