import type { SdLine } from "./sd-live";
export const PC_CATEGORY_KEYS = [
  "customer",
  "material",
  "segment",
  "mainGroup",
  "subGroup",
  "subGroup2",
  "subGroup3",
  "salesRepName",
  "industryName",
  "newRepl",
  "model",
  "productType",
  "profitCtr",
  "postingDate",
] as const;
export type PcCategoryKey = (typeof PC_CATEGORY_KEYS)[number];
export type PcCategory = {
  key: string;
  name: string;
  total: number;
  pcs: { code: string; name: string; value: number; count: number }[];
};
/** Card-only visibility: never change source rows or full-data totals. */
export function visiblePcCategories(groups: readonly PcCategory[]): PcCategory[] {
  const named = (name: string) => Boolean(name.trim()) && name.trim().toLowerCase() !== "unassigned";
  return groups.flatMap((group) => {
    if (!named(group.name)) return [];
    const pcs = group.pcs.filter((pc) => named(pc.name));
    return pcs.length ? [{ ...group, pcs }] : [];
  });
}
export function pcCategoryValue(row: SdLine, key: PcCategoryKey): string {
  if (key === "postingDate") return row.postingDate.slice(0, 7);
  if (key === "industryName") return row.industryText || row.industryName || "";
  return row[key] || "";
}
export function pcCategoryMatches(row: SdLine, key: string, value: string) {
  return (
    !PC_CATEGORY_KEYS.includes(key as PcCategoryKey) ||
    pcCategoryValue(row, key as PcCategoryKey) === value
  );
}
export function pcCategorySales(rows: readonly SdLine[], key: PcCategoryKey): PcCategory[] {
  const groups = new Map<string, PcCategory>();
  for (const r of rows) {
    const id = pcCategoryValue(r, key);
    const name =
      key === "customer"
        ? r.customerName || id
        : key === "material"
          ? r.materialDesc || id
          : key === "profitCtr"
            ? r.profitCtrName || id
            : id;
    const group = groups.get(id) ?? { key: id, name: name || "Unassigned", total: 0, pcs: [] };
    group.total += r.amount;
    let pc = group.pcs.find((p) => p.code === r.profitCtr);
    if (!pc) {
      pc = {
        code: r.profitCtr,
        name: r.profitCtrName || r.profitCtr || "Unassigned",
        value: 0,
        count: 0,
      };
      group.pcs.push(pc);
    }
    pc.value += r.amount;
    pc.count++;
    groups.set(id, group);
  }
  return [...groups.values()]
    .map((g) => ({ ...g, pcs: g.pcs.sort((a, b) => b.value - a.value) }))
    .sort((a, b) => b.total - a.total || a.key.localeCompare(b.key));
}
export function pcQuarterCategories(rows: readonly SdLine[]) {
  const groups = new Map<string, SdLine[]>();
  for (const r of rows) {
    const m = Number(r.postingDate.slice(5, 7)),
      y = Number(r.postingDate.slice(0, 4));
    if (m < 1 || m > 12 || !y) continue;
    const fy = m >= 4 ? y : y - 1,
      q = Math.floor(((m + 8) % 12) / 3) + 1,
      key = `${fy}-Q${q}`;
    const list = groups.get(key) ?? [];
    list.push(r);
    groups.set(key, list);
  }
  const multiYear = new Set([...groups.keys()].map((k) => k.slice(0, 4))).size > 1;
  return [...groups]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, rows]) => ({
      key,
      quarter: key.slice(5),
      fy: key.slice(0, 4),
      label: `QTR ${key.slice(-1)}${multiYear ? ` FY${String(Number(key.slice(0, 4)) + 1).slice(-2)}` : ""}`,
      rows,
      customers: pcCategorySales(rows, "customer").slice(0, 10),
    }));
}
