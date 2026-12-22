import { describe, expect, it, vi } from "vitest";
vi.mock("@/integrations/supabase/client", () => ({ supabase: {} }));
import { materialProfitCenterRows, resolveMaterialProfitCenter } from "./material-profit-center";
import { mapRow } from "./zfisales-map";
import { buildSdAnalytics, applySdFilters, emptySdFilters } from "./sd-live";
import { scopeRowsToAssigned } from "./user-access";
const base = { profitCtr: "SERB111", profitCtrName: "Original PC" };
describe("material profit centers", () => {
  it("prioritizes PRCTR1 and RTEXT in mapping without changing original PC", () => {
    const row = mapRow({ GJAHR: "2026", BELNR: "1", BUDAT: "20260401", PRCTR: "SERB111", LTEXT: "Original PC", PRCTR1: "PGNLB12001", RTEXT: "NCPP-Visakhapatnam (SEZ)" }, "Sales_Reports_KPI", "2026-12-22");
    expect(row?.material_profit_ctr).toBe("PGNLB12001"); expect(row?.material_profit_ctr_name).toBe("NCPP-Visakhapatnam (SEZ)"); expect(row?.profit_ctr).toBe("SERB111"); expect(row?.profit_ctr_name).toBe("Original PC");
  });
  it("falls back to SERB111 when PRCTR1 and RTEXT are empty", () => {
    expect(resolveMaterialProfitCenter({ ...base, materialProfitCtr: "", materialProfitCtrName: "" })).toEqual({ code: "SERB111", name: "Original PC" });
  });
  it("retains a code with a missing description", () => {
    expect(resolveMaterialProfitCenter({ ...base, materialProfitCtr: "PGNLB12001", materialProfitCtrName: "" })).toEqual({ code: "PGNLB12001", name: "" });
  });
  it("normalizes one name per code but never merges codes by identical names", () => {
    const rows = materialProfitCenterRows([{ ...base, materialProfitCtr: "A", materialProfitCtrName: "" }, { ...base, materialProfitCtr: "A", materialProfitCtrName: "Same name" }, { ...base, materialProfitCtr: "B", materialProfitCtrName: "Same name" }]);
    expect(rows.map((r) => r.profitCtr)).toEqual(["A", "A", "B"]); expect(rows.map((r) => r.profitCtrName)).toEqual(["Same name", "Same name", "Same name"]);
  });
  it("preserves original access restrictions before material grouping", () => {
    const source = [{ ...base, materialProfitCtr: "A" }, { profitCtr: "DENIED", profitCtrName: "Denied", materialProfitCtr: "SERB111" }];
    const scoped = scopeRowsToAssigned(source, { unrestricted: false, plants: [], profitCenters: ["SERB111"] }, { profitCentre: (r) => r.profitCtr });
    expect(materialProfitCenterRows(scoped).map((r) => r.profitCtr)).toEqual(["A"]);
  });
  it("ranks Top 10 after filtering without truncating totals or rows", () => {
    const mapped = mapRow({ GJAHR: "2026", BELNR: "1", BUDAT: "20260401" }, "Sales_Reports_KPI", "2026-12-22")!;
    // Full SdLine shape mirrors the screen's row contract.
    const template = { docNo: mapped.doc_no, docItem: "1", postingDate: "2026-04-01", month: "APR-2026", fiscalYear: "2026", plant: "", gl: "", glName: "", companyCode: "", customer: "", customerName: "", customerProfile: "", ...base, pcShortName: "", mainGroup: "", subGroup: "", subGroup2: "", subGroup3: "", newRepl: "", salesType: "Domestic", segment: "", businessSegment: "", material: "", materialDesc: "", productGroup: "", model: "", productRange: "", productType: "", divisionName: "", industryName: "", industryText: "", segmentCode: "", countryName: "", salesOrder: "", salesZone: "", salesRepName: "", incoterms: "", usageDesc: "", unit: "", quantity: 1, ah: 0, totalAh: 0, amount: 0 };
    const source = Array.from({ length: 12 }, (_, i) => ({ ...template, materialProfitCtr: `PC${i}`, materialProfitCtrName: "Shared", amount: i + 1 }));
    const rows = materialProfitCenterRows(source);
    const analytics = buildSdAnalytics(rows);
    expect(rows).toHaveLength(12); expect(analytics.kpis.revenue).toBe(78); expect(analytics.topProfitCentres).toHaveLength(10); expect(analytics.topProfitCentres[0]?.value).toBe(12);
    const filtered = applySdFilters(rows, { ...emptySdFilters, profitCentres: ["PC0", "PC11"] });
    expect(buildSdAnalytics(filtered).kpis.revenue).toBe(13); expect(buildSdAnalytics(filtered).topProfitCentres).toHaveLength(2);
  });
});
