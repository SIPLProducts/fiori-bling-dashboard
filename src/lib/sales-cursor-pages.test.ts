import { describe, expect, it } from "vitest";
import { loadSalesCursorPages, type SalesCursor } from "./sales-cursor-pages";
type Row = SalesCursor & { amount: number };
const rows: Row[] = [
  { id: "a", date: "2026-04-01", amount: 10.49 },
  { id: "b", date: "2026-04-01", amount: 20.50 },
  { id: "c", date: "2026-04-02", amount: 30.70 },
  { id: "d", date: null, amount: 40 },
];
const marker = { count: 4, latestUpdatedAt: "v1" };
describe("complete sales cursor paging", () => {
  it("reads successive short pages including duplicate dates and null dates without changing amounts", async () => {
    const seen: (SalesCursor | null)[] = [];
    const result = await loadSalesCursorPages({ readMarker: async () => marker,
      cursorOf: (r: Row) => ({ id: r.id, date: r.date }),
      readPage: async (cursor) => { seen.push(cursor); const i = cursor ? rows.findIndex((r) => r.id === cursor.id) + 1 : 0; return rows.slice(i, i + 1); },
    });
    expect(result).toEqual(rows);
    expect(seen).toEqual([null, { id: "a", date: "2026-04-01" }, { id: "b", date: "2026-04-01" }, { id: "c", date: "2026-04-02" }]);
    expect(result.reduce((sum, r) => sum + r.amount, 0)).toBeCloseTo(101.69);
  });
  it("rejects incomplete data instead of showing partial totals", async () => {
    await expect(loadSalesCursorPages({ readMarker: async () => marker, cursorOf: (r: Row) => r, readPage: async () => [], maxAttempts: 1 })).rejects.toThrow("incomplete");
  });
  it("propagates failed page requests", async () => {
    await expect(loadSalesCursorPages({ readMarker: async () => marker, cursorOf: (r: Row) => r, readPage: async () => { throw new Error("timeout"); } })).rejects.toThrow("timeout");
  });
  it("rejects repeated rows", async () => {
    await expect(loadSalesCursorPages({ readMarker: async () => marker, cursorOf: (r: Row) => r, readPage: async () => rows.slice(0, 1) })).rejects.toThrow("repeated row");
  });
  it("discards a changed snapshot and reloads the complete version", async () => {
    let calls = 0, pages = 0;
    const result = await loadSalesCursorPages({ readMarker: async () => ({ ...marker, latestUpdatedAt: calls++ === 0 ? "v1" : "v2" }), cursorOf: (r: Row) => r,
      readPage: async () => { pages++; return rows; } });
    expect(result).toEqual(rows);
    expect(pages).toBe(2);
  });
  it("handles an empty snapshot", async () => {
    expect(await loadSalesCursorPages({ readMarker: async () => ({ count: 0, latestUpdatedAt: "" }), cursorOf: (r: Row) => r, readPage: async () => [] })).toEqual([]);
  });
});