/** Display grouping only; original profit center remains the access-control key. */
export type ProfitCenterRow = {
  profitCtr: string;
  profitCtrName: string;
  materialProfitCtr?: string;
  materialProfitCtrName?: string;
};
export function resolveMaterialProfitCenter(row: ProfitCenterRow) {
  const materialCode = row.materialProfitCtr?.trim() ?? "";
  return materialCode
    ? { code: materialCode, name: row.materialProfitCtrName?.trim() ?? "" }
    : { code: row.profitCtr.trim(), name: row.profitCtrName.trim() };
}
export function materialProfitCenterRows<T extends ProfitCenterRow>(rows: T[]): T[] {
  const names = new Map<string, string>();
  for (const row of rows) {
    const pc = resolveMaterialProfitCenter(row);
    if (pc.code && pc.name && !names.has(pc.code)) names.set(pc.code, pc.name);
  }
  return rows.map((row) => {
    const pc = resolveMaterialProfitCenter(row);
    return { ...row, profitCtr: pc.code, profitCtrName: names.get(pc.code) ?? pc.name };
  });
}
