import { describe, expect, it, vi } from "vitest";
const { records, requests } = vi.hoisted(() => ({
  records: Array.from({ length: 8 }, (_, i) => ({ id: `${(i * 2).toString(16)}0000001-0000-0000-0000-000000000000`, posting_date: i === 7 ? null : "2026-04-01", amount: i + 0.5 })),
  requests: [] as { lower: string; upper: string; after: string }[],
}));
vi.mock("@/integrations/supabase/client", () => ({ supabase: { from: () => {
  let count = false, latest = false, lower = "", upper = "", after = "";
  const q = {
    select: (columns: string, opts?: { count?: string }) => { count = Boolean(opts?.count); latest = columns === "updated_at"; return q; },
    eq: () => q, order: () => q, limit: () => q, maybeSingle: () => q,
    gte: (_: string, v: string) => { lower = v; return q; },
    lt: (_: string, v: string) => { upper = v; return q; },
    gt: (_: string, v: string) => { after = v; return q; },
    then: (resolve: (v: unknown) => unknown) => {
      if (count) return Promise.resolve(resolve({ count: records.length, error: null }));
      if (latest) return Promise.resolve(resolve({ data: { updated_at: "v1" }, error: null }));
      requests.push({ lower, upper, after });
      return Promise.resolve(resolve({ data: records.filter((r) => (!lower || r.id >= lower) && (!upper || r.id < upper) && (!after || r.id > after)), error: null }));
    },
  };
  return q;
} } }));
import { fetchSdLines } from "./sd-live";
describe("parallel active sales cursors", () => {
  it("covers all eight non-overlapping ranges and preserves full amounts and null-date rows", async () => {
    const rows = await fetchSdLines();
    expect(rows).toHaveLength(8);
    expect(rows.reduce((sum, r) => sum + r.amount, 0)).toBe(32);
    expect(rows[7]?.postingDate).toBe("");
    expect(requests).toHaveLength(8);
    expect(requests[0]?.lower).toBe("00000000-0000-0000-0000-000000000000");
    expect(requests[7]?.upper).toBe("");
    for (let i = 0; i < 7; i++) expect(requests[i]?.upper).toBe(requests[i + 1]?.lower);
  });
});