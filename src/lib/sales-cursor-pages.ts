export type SalesCursor = { date: string | null; id: string };
type Marker = { count: number; latestUpdatedAt: string };
/** Complete cursor paging; a short page is not evidence of end-of-data. */
export async function loadSalesCursorPages<T>({ readMarker, readPage, cursorOf, maxAttempts = 3 }: {
  readMarker: () => Promise<Marker>;
  readPage: (cursor: SalesCursor | null) => Promise<T[]>;
  cursorOf: (row: T) => SalesCursor;
  maxAttempts?: number;
}): Promise<T[]> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const before = await readMarker();
    const rows: T[] = [], ids = new Set<string>();
    let cursor: SalesCursor | null = null;
    for (;;) {
      const page = await readPage(cursor);
      if (!page.length) break;
      for (const row of page) {
        const next = cursorOf(row);
        if (!next.id || ids.has(next.id)) throw new Error("Sales paging returned a repeated row. Please retry.");
        ids.add(next.id);
        rows.push(row);
        cursor = next;
      }
      if (rows.length >= before.count) break;
    }
    const after = await readMarker();
    if (before.count === after.count && before.latestUpdatedAt === after.latestUpdatedAt && rows.length === after.count) return rows;
  }
  throw new Error("Sales data changed or was incomplete while loading. Please retry after the current sync completes.");
}