import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import type { SdLine } from "./sd-live";
import { pcCategorySales, pcQuarterCategories, pcCategoryMatches, visiblePcCategories } from "./pc-category-sales";
import { materialProfitCenterRows } from "./material-profit-center";
const row = (changes: Partial<SdLine>): SdLine => ({
  docNo: "1",
  docItem: "1",
  postingDate: "2026-04-01",
  month: "APR-2026",
  fiscalYear: "2026",
  plant: "",
  gl: "",
  glName: "",
  companyCode: "",
  customer: "C1",
  customerName: "Customer One",
  customerProfile: "",
  profitCtr: "A",
  profitCtrName: "PC Alpha",
  pcShortName: "",
  mainGroup: "",
  subGroup: "",
  subGroup2: "",
  subGroup3: "",
  newRepl: "",
  salesType: "",
  segment: "",
  businessSegment: "",
  material: "M1",
  materialDesc: "Material One",
  productGroup: "",
  model: "",
  productRange: "",
  productType: "",
  divisionName: "",
  industryName: "",
  industryText: "",
  segmentCode: "",
  countryName: "",
  salesOrder: "",
  salesZone: "",
  salesRepName: "",
  incoterms: "",
  usageDesc: "",
  unit: "",
  quantity: 0,
  ah: 0,
  totalAh: 0,
  amount: 10,
  ...changes,
});
describe("category sales by profit center", () => {
  it("hides blank and Unassigned card categories without changing rows or totals", () => {
    const rows = ["", "   ", " Unassigned ", "BATTERY"].map((subGroup2) => row({ subGroup2 }));
    const full = pcCategorySales(rows, "subGroup2");
    expect(visiblePcCategories(full).map((g) => g.name)).toEqual(["BATTERY"]);
    expect(full.reduce((sum, g) => sum + g.total, 0)).toBe(40);
    expect(rows).toHaveLength(4);
    expect(full).toHaveLength(4);
  });
  it("hides unnamed PC contributions but preserves full category totals and code-only fallback", () => {
    const rows = materialProfitCenterRows([
      row({ profitCtr: "", profitCtrName: "", amount: 50 }),
      row({ profitCtr: "SERB111", profitCtrName: "", materialProfitCtr: "", materialProfitCtrName: "", amount: 20 }),
    ]);
    const full = pcCategorySales(rows, "customer");
    const visible = visiblePcCategories(full);
    expect(visible[0]?.pcs.map((p) => p.code)).toEqual(["SERB111"]);
    expect(visible[0]?.total).toBe(70);
    expect(full[0]?.pcs).toHaveLength(2);
  });
  it("returns no named entries when every PC contribution is unnamed", () => {
    expect(visiblePcCategories(pcCategorySales([row({ profitCtr: "", profitCtrName: "" })], "customer"))).toEqual([]);
    expect(visiblePcCategories(pcCategorySales([row({ profitCtrName: " Unassigned " })], "customer"))).toEqual([]);
  });
  it("fills Top 10 and quarterly rankings with named categories after hiding Unassigned", () => {
    const rows = [row({ customer: "", customerName: "", amount: 1000 }),
      ...Array.from({ length: 11 }, (_, i) => row({ customer: `C${i}`, customerName: `Customer ${i}`, amount: i + 1 }))];
    const visible = visiblePcCategories(pcCategorySales(rows, "customer")).slice(0, 10);
    expect(visible).toHaveLength(10);
    expect(visible[0]?.key).toBe("C10");
    expect(visible[9]?.key).toBe("C1");
    const quarter = pcQuarterCategories(rows)[0];
    expect(visiblePcCategories(pcCategorySales(quarter?.rows ?? [], "customer")).slice(0, 10)).toEqual(visible);
  });
  it("keeps customer identity and exact PC contributions", () => {
    const groups = pcCategorySales(
      [row({}), row({ profitCtr: "B", profitCtrName: "PC Beta", amount: 20 }), row({ amount: 5 })],
      "customer",
    );
    expect(groups[0]?.name).toBe("Customer One");
    expect(groups[0]?.total).toBe(35);
    expect(groups[0]?.pcs.map((p) => [p.code, p.value])).toEqual([
      ["B", 20],
      ["A", 15],
    ]);
  });
  it("does not merge customers or PCs with identical names", () => {
    const groups = pcCategorySales(
      [row({}), row({ customer: "C2", profitCtr: "B", profitCtrName: "PC Alpha" })],
      "customer",
    );
    expect(groups).toHaveLength(2);
    expect(groups.map((g) => g.key)).toEqual(["C1", "C2"]);
  });
  it("uses PRCTR fallback and material PC without losing customer names", () => {
    const rows = materialProfitCenterRows([
      row({ profitCtr: "SERB111", materialProfitCtr: "", materialProfitCtrName: "" }),
      row({ materialProfitCtr: "PGNLB12001", materialProfitCtrName: "NCPP" }),
    ]);
    const g = pcCategorySales(rows, "customer")[0];
    expect(g?.pcs.map((p) => p.code).sort()).toEqual(["PGNLB12001", "SERB111"]);
    expect(g?.name).toBe("Customer One");
  });
  it("material PC contributions reconcile including negative values", () => {
    const g = pcCategorySales(
      [
        row({ amount: 50 }),
        row({ profitCtr: "B", amount: -20 }),
        row({ profitCtr: "C", amount: 0 }),
      ],
      "material",
    )[0];
    expect(g?.name).toBe("Material One");
    expect(g?.total).toBe(30);
    expect(g?.pcs.reduce((s, p) => s + p.value, 0)).toBe(30);
  });
  it("ranks after complete aggregation and keeps full totals", () => {
    const g = pcCategorySales(
      Array.from({ length: 12 }, (_, i) => row({ customer: `C${i}`, amount: i + 1 })),
      "customer",
    );
    expect(g).toHaveLength(12);
    expect(g[0]?.total).toBe(12);
    expect(g.reduce((s, v) => s + v.total, 0)).toBe(78);
  });
  it("separates fiscal years and quarters for customer PC rankings", () => {
    const q = pcQuarterCategories([
      row({ amount: 5 }),
      row({ postingDate: "2026-07-01", amount: 20 }),
      row({ postingDate: "2027-01-01", amount: 30 }),
      row({ postingDate: "2025-04-01", amount: 40 }),
    ]);
    expect(q.map((g) => [g.key, g.customers[0]?.total])).toEqual([
      ["2025-Q1", 40],
      ["2026-Q1", 5],
      ["2026-Q2", 20],
      ["2026-Q4", 30],
    ]);
  });
  it("drilldowns match category codes rather than similar names", () => {
    expect(pcCategoryMatches(row({ customer: "C1" }), "customer", "C1")).toBe(true);
    expect(pcCategoryMatches(row({ customer: "C2" }), "customer", "C1")).toBe(false);
    expect(pcCategoryMatches(row({ material: "M2" }), "material", "M1")).toBe(false);
  });
});
