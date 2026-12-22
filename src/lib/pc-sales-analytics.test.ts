import { describe, expect, it } from "vitest";
import { buildPcSalesAnalytics } from "./pc-sales-analytics";
import { materialProfitCenterRows } from "./material-profit-center";
const row = (profitCtr: string, amount: number, postingDate = "2026-04-01") => ({
  profitCtr,
  profitCtrName: "Shared name",
  postingDate,
  amount,
  quantity: 2,
  totalAh: 3,
});
describe("Profit Center Wise Sales cards", () => {
  it("uses PRCTR1 and retains PRCTR fallback in every aggregate", () => {
    const rows = materialProfitCenterRows([
      { ...row("SERB111", 10), materialProfitCtr: "", materialProfitCtrName: "" },
      { ...row("SOURCE", 20), materialProfitCtr: "PGNLB12001", materialProfitCtrName: "NCPP" },
    ]);
    const a = buildPcSalesAnalytics(rows);
    expect(a.groups.map((g) => g.code)).toEqual(["PGNLB12001", "SERB111"]);
    expect(a.total).toBe(30);
    expect(a.quarters[0]?.total).toBe(30);
    expect(a.monthly[0]?.values).toEqual({ PGNLB12001: 20, SERB111: 10 });
  });
  it("does not merge different codes with the same name", () => {
    expect(buildPcSalesAnalytics([row("A", 10), row("B", 20)]).groups).toHaveLength(2);
  });
  it("ranks top 10 without dropping remaining PC totals", () => {
    const a = buildPcSalesAnalytics(Array.from({ length: 12 }, (_, i) => row(`PC${i}`, i + 1)));
    expect(a.top10).toHaveLength(10);
    expect(a.top10[0]?.code).toBe("PC11");
    expect(a.total).toBe(78);
    expect(a.groups).toHaveLength(12);
    expect(Object.values(a.monthly[0]?.values ?? {}).reduce((s, v) => s + v, 0)).toBe(78);
  });
  it("uses April–March quarters and ranks each quarter independently", () => {
    const a = buildPcSalesAnalytics([
      row("A", 10),
      row("B", 20),
      row("A", 40, "2026-07-01"),
      row("B", 30, "2026-10-01"),
      row("C", 50, "2027-01-01"),
    ]);
    expect(a.quarters.map((q) => [q.key, q.groups[0]?.code, q.total])).toEqual([
      ["Q1", "B", 30],
      ["Q2", "A", 40],
      ["Q3", "B", 30],
      ["Q4", "C", 50],
    ]);
    expect(a.quarters.reduce((s, q) => s + q.total, 0)).toBe(a.total);
  });
  it("keeps date-specific PC series and chronological month order", () => {
    const a = buildPcSalesAnalytics([row("A", 7, "2026-06-01"), row("B", 3), row("A", 2)]);
    expect(a.monthly).toEqual([
      { period: "2026-04", values: { B: 3, A: 2 } },
      { period: "2026-06", values: { A: 7 } },
    ]);
  });
  it("keeps negative/zero amounts and derives AH sales from positive Total AH only", () => {
    const a = buildPcSalesAnalytics([row("A", -5), { ...row("B", 10), totalAh: 0 }, row("C", 0)]);
    expect(a.total).toBe(5);
    expect(a.ahSales).toBe(-5);
    expect(a.totalAh).toBe(6);
    expect(a.groups).toHaveLength(3);
  });
  it("calculates all cards from only the provided filtered rows", () => {
    const a = buildPcSalesAnalytics(
      [row("A", 10), row("B", 20)].filter((r) => r.profitCtr === "A"),
    );
    expect(a.total).toBe(10);
    expect(a.groups.map((g) => g.code)).toEqual(["A"]);
    expect(a.quarters[0]?.groups.map((g) => g.code)).toEqual(["A"]);
  });
});
