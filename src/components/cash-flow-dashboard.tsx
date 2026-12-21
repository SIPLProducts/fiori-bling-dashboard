import { usePlantNames } from "@/hooks/use-plant-names";
import { fullInr } from "@/lib/format";
import { plantShort } from "@/lib/plant-names";
import { SyncNowButton } from "@/components/sync-now-button";
import { useUserAccess } from "@/lib/use-user-access";
import { restrictToAssigned, scopeRowsToAssigned } from "@/lib/user-access";
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { RefreshCw, CloudDownload, Filter, RotateCcw, ChevronDown, ChevronUp } from "lucide-react";
import { toast } from "sonner";
import { runNamedEndpointSync } from "@/lib/sap-api.functions";
import { cashFlowQueryOptions } from "@/lib/cash-flow-data";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, ChevronsLeft, ChevronsRight, Database, Download, Search, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { CashNaturePanel, CashPlantPanel, CashSpark, CashTrendPanel } from "@/components/cash-flow-charts";
import { FilterMultiSelect } from "@/components/filter-multi-select";
import { CASH_FILTERS, CRORE, rowNet, cashTotals, cashLedgerTotals, cashTrend, downloadCashLedger, filterCashRows, searchCashLedger, type CashFilters } from "@/lib/cash-flow";
import { TableAccessGate } from "@/components/table-access-gate";
const number = (value: number) => value.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const money = (value: number) => `₹${number(value / CRORE)} Cr`;
const classColorIndex = (classification: string) => { let hash = 0; for (const ch of classification) hash = (hash * 31 + ch.charCodeAt(0)) % 5; return hash; };
export function CashFlowDashboard({ canSync = false }: { canSync?: boolean }) {
  usePlantNames();
  const [syncing, setSyncing] = useState(false);
  const [filters, setFilters] = useState<CashFilters>({}); const [search, setSearch] = useState(""); const [page, setPage] = useState(1); const [pageSize, setPageSize] = useState(10); const [filtersOpen, setFiltersOpen] = useState(true);
  const [quarterly, setQuarterly] = useState(false); const [history, setHistory] = useState(false); const [downloading, setDownloading] = useState(false); const [downloadError, setDownloadError] = useState("");
  const query = useQuery(cashFlowQueryOptions()); const access = useUserAccess(); const all = useMemo(() => scopeRowsToAssigned(query.data?.rows ?? [], access, { plant: r => r.plant, profitCentre: r => r.profitCentre }), [query.data, access]);
  const filterDefs = CASH_FILTERS.filter(([key]) => key !== "year" && key !== "quarter");
  const nameOf = (key: string, value: string) => { const r = all.find(x => (x as Record<string, unknown>)[key] === value); return key === "profitCentre" && r?.profitCentreName ? `${value} — ${r.profitCentreName}` : key === "glCode" && r?.glName ? `${value} — ${r.glName}` : value; };
  const optionsFor = (key: string) => restrictToAssigned([...new Set(all.map(row => (row as unknown as Record<string, string | undefined>)[key]).filter((value): value is string => Boolean(value)))].sort().map(value => ({ value, label: nameOf(key, value) })), key === "plant" ? access?.plants : key === "profitCentre" ? access?.profitCenters : undefined, access?.unrestricted, o => o.value);
  const activeFilterCount = filterDefs.filter(([key]) => filters[key] != null).length;
  const resetFilters = () => { setFilters({}); setPage(1); };
  const rows = useMemo(() => filterCashRows(all, filters), [all, filters]); const totals = cashTotals(rows);
  const ledger = useMemo(() => searchCashLedger(rows, search), [rows, search]); const pages = Math.max(1, Math.ceil(ledger.length / pageSize));
  const currentPage = Math.min(page, pages); const visible = ledger.slice((currentPage - 1) * pageSize, currentPage * pageSize);
  async function sync() { setSyncing(true); try { const r = await runNamedEndpointSync("ZCASH_FLOW"); if (r.status === "error") toast.error(r.message || "ZCASH_FLOW sync failed"); else { toast.success(r.received ? `Synced — ${r.received.toLocaleString("en-IN")} received, ${(r.stored ?? r.inserted).toLocaleString("en-IN")} stored` : (r.message || "No data returned — existing data unchanged")); await query.refetch(); } } catch (e) { toast.error(e instanceof Error ? e.message : "ZCASH_FLOW sync failed"); } finally { setSyncing(false); } }
  const ledgerSum = cashLedgerTotals(ledger);
  async function download() { setDownloading(true); setDownloadError(""); try { await downloadCashLedger(ledger); } catch { setDownloadError("Could not download the report. Please try again."); } finally { setDownloading(false); } }
  return <main className="cash-dashboard">
    <header className="cash-header"><div><h1>CASH FLOW DASHBOARD</h1><p>Realtime Financial & Cash Position Tracking</p></div><div className="flex items-center gap-2">{query.data?.syncedAt ? <span className="text-xs text-muted-foreground">Last Sync: {new Date(query.data.syncedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", day: "2-digit", month: "2-digit", year: "numeric", hour: "2-digit", minute: "2-digit", hour12: true }).replace(/\//g, ".")} IST</span> : null}<Button variant="action" size="icon" aria-label="Refresh cash flow data" title="Reload cash flow data from the database" disabled={query.isFetching} onClick={() => query.refetch()}><RefreshCw className={query.isFetching ? "animate-spin" : ""} /></Button><SyncNowButton endpointName="ZCASH_FLOW" label="Cash Flow" onSynced={() => query.refetch()} /></div></header>
    {query.isLoading ? <div className="py-16 text-center text-muted-foreground"><Loader2 className="mx-auto mb-2 animate-spin" />Loading cash flow data…</div> : query.isError ? <div className="py-16 text-center text-destructive">Could not load cash flow data. Click Refresh to try again.</div> : !all.length ? <div className="py-16 text-center text-muted-foreground">No ZCASH_FLOW data yet. Run the ZCASH_FLOW sync in SAP API Settings.</div> : <>
    <section data-pdf-exclude className="cash-filter-card rounded-md border border-border bg-card shadow-tile">
      <div className="grid min-h-8 grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-3 py-1">
        <div className="flex min-w-0 items-center gap-2">
          <Filter className="size-4 shrink-0 text-primary" />
          <h2 className="text-sm font-semibold text-card-foreground">Smart Filters</h2>
          {activeFilterCount > 0 ? <span className="rounded-sm border border-primary/20 bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">{activeFilterCount} active</span> : null}
          <span className="hidden text-[10px] text-muted-foreground sm:inline">{rows.length.toLocaleString("en-IN")} of {all.length.toLocaleString("en-IN")} records</span>
        </div>
        <div className="flex items-center gap-1">
          <Button type="button" variant="reset" className="disabled:opacity-75" size="sm" onClick={resetFilters} disabled={activeFilterCount === 0}><RotateCcw className="size-3.5" />Reset</Button>
          <Button type="button" variant="ghost" size="icon" aria-expanded={filtersOpen} aria-controls="cash-smart-filters" aria-label={filtersOpen ? "Collapse Smart Filters" : "Expand Smart Filters"} onClick={() => setFiltersOpen((open) => !open)}>{filtersOpen ? <ChevronUp /> : <ChevronDown />}</Button>
        </div>
      </div>
      {filtersOpen ? <div id="cash-smart-filters" className="cash-filters grid gap-2 border-t border-border px-3 py-2 sm:grid-cols-2">
        {filterDefs.map(([key, label]) => <FilterMultiSelect key={key} label={label} selected={filters[key] ?? null} options={optionsFor(key)} onChange={value => { setFilters(previous => ({ ...previous, [key]: value })); setPage(1); }} placeholder="No values selected" />)}
      </div> : null}
    </section>
    <div className="cash-kpis">
      <section className="cash-kpi cash-kpi-net"><h2>NET CASH FLOW</h2><div className="cash-kpi-line"><strong data-testid="cash-net">{money(totals.net)}</strong></div></section>
      <section className="cash-kpi"><h2>TOTAL CREDITS<span className="cash-icon text-success bg-success/10"><ArrowUp /></span></h2><div className="cash-kpi-line"><strong className="text-success">{money(totals.credit)}</strong></div></section>
      <section className="cash-kpi"><h2>TOTAL DEBITS<span className="cash-icon text-destructive bg-destructive/10"><ArrowDown /></span></h2><div className="cash-kpi-line"><strong className="text-destructive">{money(totals.debit)}</strong></div></section>
      <section className="cash-kpi"><h2>ACTIVE PLANTS & GLs<span className="cash-icon text-primary bg-primary/10"><Database /></span></h2><div className="cash-kpi-line"><strong>{totals.plants} Plants | {totals.gls} GLs</strong></div></section>
    </div>
    {rows.length ? <div className="cash-chart-row">{cashTrend(rows, false).length ? <CashTrendPanel rows={rows} quarterly={quarterly} onChange={setQuarterly} /> : <section className="cash-panel cash-trend"><div className="cash-panel-heading"><h2>Credit vs Debit Trend</h2></div><div className="flex flex-1 items-center justify-center p-6 text-center text-xs text-muted-foreground">Trend needs dated SAP data — not provided by ZCASH_FLOW yet.</div></section>}<CashPlantPanel rows={rows} /><CashNaturePanel rows={rows} /></div> : <div className="py-16 text-center text-muted-foreground">No transactions match the selected filters.</div>}
    <TableAccessGate screenKey="fi.cash-flow"><section data-pdf-exclude className="cash-ledger"><div className="cash-ledger-heading"><h2>Cash Flow Transaction Ledger</h2><div className="cash-ledger-tools"><div className="relative"><Search className="absolute left-2 top-2 size-4 text-muted-foreground" /><Input aria-label="Search cash flow ledger" placeholder="Search" value={search} onChange={event => { setSearch(event.target.value); setPage(1); }} className="h-8 pl-8" /></div><Button size="sm" onClick={download} title="Download the filtered ledger as an Excel file" disabled={downloading || !ledger.length}>{downloading ? <Loader2 className="animate-spin" /> : <Download />}Download Report</Button></div></div>
      {downloadError ? <p role="alert" className="text-sm text-destructive">{downloadError}</p> : null}
      <div className="cash-table-scroll"><table><thead><tr>{["Plant", "Plant Short Name", "Profit Centre", "PC Group", "GL Code", "Classification", "Nature", "Credit (₹)", "Debit (₹)", "Net Balance"].map(label => <th key={label}>{label}</th>)}</tr></thead><tbody>{visible.map(row => <tr key={row.id} data-classification={row.classification || "—"} data-class-color={classColorIndex(row.classification)}><td>{row.plant}</td><td>{plantShort(row.plant)}</td><td title={row.profitCentreName}>{row.profitCentre}</td><td>{row.pcGroup}</td><td title={row.glName}>{row.glCode}</td><td>{row.classification}</td><td>{row.nature}</td><td>{number(row.credit)}</td><td>{number(row.debit)}</td><td className={rowNet(row) >= 0 ? "text-success" : "text-destructive"}>{rowNet(row) > 0 ? "+" : ""}{number(rowNet(row))}</td></tr>)}{!visible.length ? <tr><td colSpan={10} className="py-8 text-center">No matching transactions</td></tr> : null}</tbody>{ledger.length ? <tfoot><tr className="font-semibold"><td colSpan={7}>Total</td><td>{number(ledgerSum.credit)}</td><td>{number(ledgerSum.debit)}</td><td className={ledgerSum.net >= 0 ? "text-success" : "text-destructive"}>{ledgerSum.net > 0 ? "+" : ""}{number(ledgerSum.net)}</td></tr></tfoot> : null}</table></div>
      <nav className="cash-pagination" aria-label="Ledger pagination"><span>{ledger.length.toLocaleString("en-IN")} records</span><div><Select value={String(pageSize)} onValueChange={value => { setPageSize(Number(value)); setPage(1); }}><SelectTrigger aria-label="Rows per page" title="Rows to show per page" className="cash-page-size h-7 w-[92px] bg-card text-xs"><SelectValue /></SelectTrigger><SelectContent>{[10, 50, 100, 500].map(size => <SelectItem key={size} value={String(size)}>{size} / page</SelectItem>)}</SelectContent></Select>{[{ label: "First page", icon: ChevronsLeft, next: 1, disabled: currentPage === 1 }, { label: "Previous page", icon: ChevronLeft, next: currentPage - 1, disabled: currentPage === 1 }].map(({ label, icon: Icon, next, disabled }) => <Button key={label} variant="ghost" size="icon" aria-label={label} title={label} disabled={disabled} onClick={() => setPage(next)}><Icon /></Button>)}<span className="cash-page-number">{currentPage}</span><span className="text-muted-foreground text-xs">of {pages}</span>{[{ label: "Next page", icon: ChevronRight, next: currentPage + 1, disabled: currentPage === pages }, { label: "Last page", icon: ChevronsRight, next: pages, disabled: currentPage === pages }].map(({ label, icon: Icon, next, disabled }) => <Button key={label} variant="ghost" size="icon" aria-label={label} title={label} disabled={disabled} onClick={() => setPage(next)}><Icon /></Button>)}</div></nav>
    </section></TableAccessGate>
    </>}
    <Dialog open={history} onOpenChange={setHistory}><DialogContent className="max-h-[85vh] overflow-auto"><DialogHeader><DialogTitle>Cash Flow History</DialogTitle></DialogHeader><table className="cash-history-table"><thead><tr><th>Month</th><th>Credit (₹)</th><th>Debit (₹)</th><th>Net (₹)</th></tr></thead><tbody>{cashTrend(rows, false).map(row => <tr key={row.name}><td>{row.name}</td><td>{fullInr(row.credit * 1e7)}</td><td>{fullInr(row.debit * 1e7)}</td><td>{fullInr(row.net * 1e7)}</td></tr>)}</tbody></table></DialogContent></Dialog>
  </main>;
}