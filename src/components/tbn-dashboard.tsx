import { groupBarLabel } from "@/lib/group-bar-label";
import { datedFileName } from "@/lib/format";
import { useMemo, useRef, useState } from "react";
import { Link } from "@tanstack/react-router";
import { AlertTriangle, ArrowDownRight, ArrowUpRight, BookOpen, Building2, CircleDollarSign, Download, Filter, LoaderCircle, RotateCcw, Scale, Search, TableProperties } from "lucide-react";
import { toast } from "sonner";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, Legend, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Panel } from "@/components/report-shell";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { MultiSelect } from "@/components/multi-select";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { aggregateZtbn, profitCentresFromColumns, type ZtbnBalanceType, type ZtbnCentreSummary, type ZtbnColumn, type ZtbnGlSummary, type ZtbnRow } from "@/lib/ztbn";
import { exportDashboardPdf } from "@/lib/chart-export";
import { useIsMobile } from "@/hooks/use-mobile";
import { TableAccessGate } from "@/components/table-access-gate";

function money(value: number) {
  const absolute = Math.abs(value);
  if (absolute >= 1e7) return `₹ ${(value / 1e7).toLocaleString("en-IN", { maximumFractionDigits: 2 })} Cr`;
  if (absolute >= 1e5) return `₹ ${(value / 1e5).toLocaleString("en-IN", { maximumFractionDigits: 2 })} L`;
  return `₹ ${value.toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

function chartValue(value: number) {
  const absolute = Math.abs(value);
  if (absolute >= 1e7) return `${(value / 1e7).toLocaleString("en-IN", { maximumFractionDigits: 1 })} Cr`;
  if (absolute >= 1e5) return `${(value / 1e5).toLocaleString("en-IN", { maximumFractionDigits: 1 })} L`;
  if (absolute >= 1e3) return `${(value / 1e3).toLocaleString("en-IN", { maximumFractionDigits: 1 })} K`;
  return value.toLocaleString("en-IN", { maximumFractionDigits: 0 });
}

function visibleBarValue(value: unknown) {
  const n = Number(value), abs = Math.abs(n);
  if (!Number.isFinite(n) || n === 0) return "";
  if (abs >= 1e7) return `${groupBarLabel(n / 1e7)} Cr`;
  if (abs >= 1e5) return `${groupBarLabel(n / 1e5)} L`;
  if (abs >= 1e3) return `${groupBarLabel(n / 1e3)} K`;
  return groupBarLabel(n);
}

function visibleChartValue(value: unknown) {
  const numericValue = Number(value);
  return Number.isFinite(numericValue) && numericValue !== 0 ? chartValue(numericValue) : "";
}

function DenseChartFrame({ children, minWidth = 680 }: { children: React.ReactNode; minWidth?: number }) {
  return <div className="overflow-x-auto pb-1" tabIndex={0} aria-label="Scrollable chart"><div className="h-[220px]" style={{ minWidth }}>
    {children}
  </div></div>;
}

const tooltipStyle = { borderColor: "var(--border)", borderRadius: 6, background: "var(--popover)", color: "var(--popover-foreground)", fontSize: 11 };

function Metric({ label, value, icon: Icon, cardTone, iconTone }: { label: string; value: string; icon: typeof Scale; cardTone: string; iconTone: string }) {
  return <div className={`min-w-0 rounded-md border p-3 shadow-tile transition-shadow hover:shadow-tile-hover ${cardTone}`}>
    <div className="flex items-start justify-between gap-2"><p className="text-[10px] font-semibold uppercase text-foreground/70">{label}</p><span className={`grid size-8 shrink-0 place-items-center rounded-md ${iconTone}`}><Icon className="size-4" /></span></div>
    <p className="mt-2 truncate text-base font-semibold tabular-nums text-foreground" title={value}>{value}</p>
  </div>;
}

function DetailDialog({ row, onClose }: { row: ZtbnGlSummary | null; onClose: () => void }) {
  return <Dialog open={Boolean(row)} onOpenChange={(open) => { if (!open) onClose(); }}><DialogContent><DialogHeader><DialogTitle>{row?.glCode} · {row?.description}</DialogTitle><DialogDescription>Exact values contributing to this dashboard row.</DialogDescription></DialogHeader>
    {row ? <dl className="grid grid-cols-2 gap-3 text-sm"><div className="rounded-md border border-primary/30 bg-primary/10 p-3"><dt className="text-primary">Debit</dt><dd className="mt-1 font-semibold tabular-nums text-foreground">{money(row.debit)}</dd></div><div className="rounded-md border border-success/30 bg-success/10 p-3"><dt className="text-success">Credit</dt><dd className="mt-1 font-semibold tabular-nums text-foreground">{money(row.credit)}</dd></div><div className="rounded-md border border-warning/35 bg-warning/15 p-3"><dt className="text-warning-foreground">Net balance</dt><dd className={`mt-1 font-semibold tabular-nums ${row.net < 0 ? "text-destructive" : "text-success"}`}>{money(row.net)}</dd></div><div className="rounded-md border border-accent-foreground/25 bg-accent p-3"><dt className="text-accent-foreground">Cumulative balance</dt><dd className="mt-1 font-semibold tabular-nums text-foreground">{money(row.cumulativeBalance)}</dd></div></dl> : null}
  </DialogContent></Dialog>;
}

type DrilldownMetric = "debit" | "credit" | "net";

type ChartDrilldown = {
  title: string;
  context: string;
  metric: DrilldownMetric;
  total: number;
  rows: ZtbnGlSummary[];
};

function ChartDrilldownDialog({ drilldown, onClose }: { drilldown: ChartDrilldown | null; onClose: () => void }) {
  const [query, setQuery] = useState("");
  const matchingRows = useMemo(() => {
    if (!drilldown) return [];
    const term = query.trim().toLowerCase();
    return drilldown.rows
      .filter((row) => row[drilldown.metric] !== 0)
      .filter((row) => !term || `${row.glCode} ${row.description}`.toLowerCase().includes(term))
      .sort((a, b) => Math.abs(b[drilldown.metric]) - Math.abs(a[drilldown.metric]));
  }, [drilldown, query]);

  const close = () => {
    setQuery("");
    onClose();
  };

  return <Dialog open={Boolean(drilldown)} onOpenChange={(open) => { if (!open) close(); }}><DialogContent className="max-h-[85vh] max-w-4xl overflow-hidden p-0"><DialogHeader className="border-b border-border px-5 py-4"><DialogTitle>{drilldown?.title}</DialogTitle><DialogDescription>{drilldown?.context} · Exact selected value: {money(drilldown?.total ?? 0)}</DialogDescription></DialogHeader>
    <div className="min-h-0 px-5 pb-5"><div className="my-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3"><div className="relative min-w-0"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search GL code or description" className="pl-9" /></div><span className="shrink-0 text-xs text-muted-foreground">{matchingRows.length.toLocaleString("en-IN")} entries</span></div>
      <div className="max-h-[55vh] overflow-auto rounded-md border border-border"><table className="w-full min-w-[720px] text-xs"><thead className="sticky top-0 z-10 bg-card"><tr className="border-b"><th className="px-3 py-2 text-left">GL Account</th><th className="px-3 text-left">Description</th><th className="px-3 text-right text-primary">Debit</th><th className="px-3 text-right text-success">Credit</th><th className="px-3 text-right">Net</th><th className="px-3 text-right">Contribution</th></tr></thead><tbody>{matchingRows.map((row) => { const contribution = drilldown && drilldown.total !== 0 ? Math.abs(row[drilldown.metric] / drilldown.total) * 100 : 0; return <tr key={row.id} className="border-b last:border-0"><td className="px-3 py-2 font-medium">{row.glCode}</td><td className="max-w-64 truncate px-3" title={row.description}>{row.description}</td><td className="bg-primary/5 px-3 text-right tabular-nums">{money(row.debit)}</td><td className="bg-success/5 px-3 text-right tabular-nums">{money(row.credit)}</td><td className={`px-3 text-right tabular-nums ${row.net < 0 ? "text-destructive" : "text-success"}`}>{money(row.net)}</td><td className="px-3 text-right font-medium tabular-nums">{contribution.toLocaleString("en-IN", { maximumFractionDigits: 1 })}%</td></tr>; })}</tbody></table>{matchingRows.length === 0 ? <p className="px-4 py-8 text-center text-sm text-muted-foreground">No contributing GL entries match this search.</p> : null}</div>
    </div>
  </DialogContent></Dialog>;
}

export function TbnDashboard({ rows, columns }: { rows: ZtbnRow[]; columns: ZtbnColumn[] }) {
  const isMobile = useIsMobile();
  const profitCentres = useMemo(() => profitCentresFromColumns(columns), [columns]);
  const [selectedProfitCentres, setSelectedProfitCentres] = useState<string[]>([]);
  const [search, setSearch] = useState("");
  const [balanceType, setBalanceType] = useState<ZtbnBalanceType>("all");
  const [minAmount, setMinAmount] = useState("");
  const [maxAmount, setMaxAmount] = useState("");
  const [detail, setDetail] = useState<ZtbnGlSummary | null>(null);
  const [chartDrilldown, setChartDrilldown] = useState<ChartDrilldown | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const reportRef = useRef<HTMLDivElement>(null);
  const parsedMin = minAmount === "" ? null : Number(minAmount);
  const parsedMax = maxAmount === "" ? null : Number(maxAmount);
  const summary = useMemo(() => aggregateZtbn(rows, profitCentres, selectedProfitCentres, search, balanceType, Number.isFinite(parsedMin) ? parsedMin : null, Number.isFinite(parsedMax) ? parsedMax : null), [rows, profitCentres, selectedProfitCentres, search, balanceType, parsedMin, parsedMax]);
  const activeFilterCount = Number(selectedProfitCentres.length > 0) + Number(Boolean(search.trim())) + Number(balanceType !== "all") + Number(minAmount !== "") + Number(maxAmount !== "");
  const resetFilters = () => {
    setSelectedProfitCentres([]);
    setSearch("");
    setBalanceType("all");
    setMinAmount("");
    setMaxAmount("");
  };
  const downloadPdf = async () => {
    setIsExporting(true);
    try {
      await exportDashboardPdf(reportRef.current, datedFileName("TBN", "pdf"), "[data-pdf-exclude]", { footerText: "HBL Confidential — Internal Use Only", preserveComputedChartColors: true });
      toast.success("TBN report downloaded");
    } catch {
      toast.error("Unable to create the TBN report");
    } finally {
      setIsExporting(false);
    }
  };
  const leadingCentres = [...summary.centres].sort((a, b) => Math.abs(b.net) - Math.abs(a.net)).slice(0, 8).map((item) => ({ ...item, short: item.label.split("/")[0] }));
  const topGl = [...summary.glRows].sort((a, b) => Math.abs(b.net) - Math.abs(a.net)).slice(0, 8);
  const composition = [{ name: "Debit", value: summary.totalDebit }, { name: "Credit", value: summary.totalCredit }];
  const zeroAccounts = summary.glRows.filter((row) => row.debit === 0 && row.credit === 0).length;
  const debitHeavy = summary.glRows.filter((row) => row.debit > row.credit).length;
  const creditHeavy = summary.glRows.filter((row) => row.credit > row.debit).length;
  const alerts = [
    { label: "High-value balances", value: topGl.filter((row) => Math.abs(row.net) >= Math.abs(topGl[0]?.net ?? 0) * .5).length, tone: "text-destructive", surface: "border-destructive/30 bg-destructive/10" },
    { label: "Debit-heavy GLs", value: debitHeavy, tone: "text-primary", surface: "border-primary/30 bg-primary/10" },
    { label: "Credit-heavy GLs", value: creditHeavy, tone: "text-success", surface: "border-success/30 bg-success/10" },
    { label: "Zero-balance GLs", value: zeroAccounts, tone: "text-muted-foreground", surface: "border-border bg-secondary" },
  ];
  const latestImport = rows.reduce<string | null>((latest, row) => {
    const value = typeof row["imported_at"] === "string" ? row["imported_at"] : null;
    return value && (!latest || value > latest) ? value : latest;
  }, null);
  const openCentreDrilldown = (centre: ZtbnCentreSummary, metric: DrilldownMetric) => {
    const metricLabel = metric === "net" ? "Net Balance" : metric === "debit" ? "Debit" : "Credit";
    setChartDrilldown({ title: `${centre.label.split("/")[0]} · ${metricLabel}`, context: centre.label, metric, total: centre[metric], rows: centre.glRows });
  };
  const openCompositionDrilldown = (metric: "debit" | "credit") => setChartDrilldown({
    title: `${metric === "debit" ? "Debit" : "Credit"} Composition`,
    context: "All currently filtered profit centres",
    metric,
    total: metric === "debit" ? summary.totalDebit : summary.totalCredit,
    rows: summary.glRows,
  });
  return <>
    <div className="mb-3 rounded-md border border-primary/20 bg-card shadow-tile">
      <div className="flex flex-col gap-2 border-b border-primary/15 px-3 py-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex min-w-0 items-center gap-2"><span className="size-2 shrink-0 rounded-full bg-success" /><div className="min-w-0"><p className="text-xs font-semibold text-success">Live ZTBN data</p><p className="truncate text-[10px] text-muted-foreground">{latestImport ? `Last updated ${new Date(latestImport).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}` : "Connected to the current trial balance"}</p></div></div>
        <div className="flex flex-wrap gap-2"><Button type="button" variant="outline" onClick={downloadPdf} disabled={isExporting}>{isExporting ? <LoaderCircle className="size-4 animate-spin" /> : <Download className="size-4" />}Download PDF</Button><TableAccessGate screenKey="fi.tbn"><Button asChild variant="outline"><Link to="/reports/fi/tbn/table"><TableProperties className="size-4" />Full ZTBN Table</Link></Button></TableAccessGate></div>
      </div>
      <div className="px-3 py-2">
        <div className="mb-2 flex items-center justify-between gap-3"><div className="flex items-center gap-2"><Filter className="size-4 text-primary" /><span className="text-sm font-semibold text-foreground">Filters</span>{activeFilterCount > 0 ? <span className="rounded-sm border border-primary/20 bg-primary/10 px-1.5 py-0.5 text-[10px] font-semibold text-primary">{activeFilterCount} active</span> : null}</div><Button type="button" variant="reset" size="sm" onClick={resetFilters} disabled={activeFilterCount === 0}><RotateCcw className="size-3.5" />Reset</Button></div>
        <div className="grid gap-2 md:grid-cols-2 xl:grid-cols-5">
          <div><label className="mb-1 block text-[10px] font-semibold uppercase text-muted-foreground">Profit Centre</label><MultiSelect options={profitCentres.map((centre) => ({ value: centre.key, label: centre.label }))} selected={selectedProfitCentres} onChange={setSelectedProfitCentres} placeholder="All profit centres" /></div>
          <div><label className="mb-1 block text-[10px] font-semibold uppercase text-muted-foreground">GL Account</label><div className="relative"><Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Code or description" className="bg-card pl-9" /></div></div>
          <div><label className="mb-1 block text-[10px] font-semibold uppercase text-muted-foreground">Balance Type</label><Select value={balanceType} onValueChange={(value) => setBalanceType(value as ZtbnBalanceType)}><SelectTrigger className="w-full bg-card"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All balances</SelectItem><SelectItem value="debit">Debit-heavy</SelectItem><SelectItem value="credit">Credit-heavy</SelectItem><SelectItem value="zero">Zero balance</SelectItem></SelectContent></Select></div>
          <div><label htmlFor="tbn-min-amount" className="mb-1 block text-[10px] font-semibold uppercase text-muted-foreground">Minimum absolute balance</label><Input id="tbn-min-amount" type="number" min="0" value={minAmount} onChange={(event) => setMinAmount(event.target.value)} placeholder="No minimum" className="bg-card" /></div>
          <div><label htmlFor="tbn-max-amount" className="mb-1 block text-[10px] font-semibold uppercase text-muted-foreground">Maximum absolute balance</label><Input id="tbn-max-amount" type="number" min="0" value={maxAmount} onChange={(event) => setMaxAmount(event.target.value)} placeholder="No maximum" className="bg-card" /></div>
        </div>
        <p className="mt-1.5 text-[10px] text-muted-foreground">Date, monthly, quarterly, company, and plant filters will become available when those fields are supplied in ZTBN.</p>
      </div>
    </div>

    <div ref={reportRef} className="bg-background pb-1">
    <div className="mb-2 flex items-end justify-between gap-3"><div><p className="text-sm font-semibold text-foreground">Financial Overview</p><p className="text-[10px] text-muted-foreground">Current filtered ZTBN dashboard · {activeFilterCount > 0 ? `${activeFilterCount} active filters` : "All records"}</p></div><p className="text-[10px] text-muted-foreground">{summary.accountCount.toLocaleString("en-IN")} GL accounts</p></div>
    <div className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-6">
      <Metric label="Total Debit" value={money(summary.totalDebit)} icon={ArrowUpRight} cardTone="border-primary/30 bg-primary/10" iconTone="bg-primary/15 text-primary" />
      <Metric label="Total Credit" value={money(summary.totalCredit)} icon={ArrowDownRight} cardTone="border-success/30 bg-success/10" iconTone="bg-success/15 text-success" />
      <Metric label="Net Balance" value={money(summary.netBalance)} icon={Scale} cardTone="border-warning/35 bg-warning/15" iconTone="bg-warning/20 text-warning-foreground" />
      <Metric label="Cumulative Balance" value={money(summary.cumulativeBalance)} icon={CircleDollarSign} cardTone="border-accent-foreground/25 bg-accent" iconTone="bg-accent-foreground/10 text-accent-foreground" />
      <Metric label="GL Accounts" value={summary.accountCount.toLocaleString("en-IN")} icon={BookOpen} cardTone="border-border bg-secondary" iconTone="bg-foreground/10 text-foreground" />
      <Metric label="Profit Centres" value={summary.centres.length.toLocaleString("en-IN")} icon={Building2} cardTone="border-primary/25 bg-primary/5" iconTone="bg-primary/10 text-primary" />
    </div>

    {summary.accountCount === 0 ? <div className="mt-3 rounded-md border border-dashed border-border bg-muted/25 px-4 py-8 text-center text-sm text-muted-foreground">No GL accounts match the selected filters.</div> : null}

    <div className="mt-2 grid grid-cols-1 gap-2 lg:grid-cols-12">
      <Panel title="Debit vs Credit by Profit Centre" className="border-primary/20 bg-primary/5 p-3 [&>div:first-child]:mb-2 lg:col-span-4"><DenseChartFrame minWidth={620}><ResponsiveContainer width="100%" height="100%"><BarChart data={leadingCentres} margin={{ top: 28, right: 12, left: 4 }} className="cursor-pointer"><CartesianGrid vertical={false} stroke="var(--chart-grid-line)" /><XAxis dataKey="short" tick={{ fontSize: 9 }} interval={0} angle={-18} height={48} /><YAxis tick={{ fontSize: 9 }} tickFormatter={(v) => chartValue(v)} /><Tooltip contentStyle={tooltipStyle} formatter={(value: number) => money(value)} /><Legend wrapperStyle={{ fontSize: 10 }} /><Bar dataKey="debit" name="Debit" fill="var(--primary)" radius={[2, 2, 0, 0]} isAnimationActive={false} onClick={(data) => openCentreDrilldown(data as ZtbnCentreSummary, "debit")}><LabelList dataKey="debit" position="top" offset={5} formatter={visibleBarValue} className="fill-foreground text-[8px]" /></Bar><Bar dataKey="credit" name="Credit" fill="var(--success)" radius={[2, 2, 0, 0]} isAnimationActive={false} onClick={(data) => openCentreDrilldown(data as ZtbnCentreSummary, "credit")}><LabelList dataKey="credit" position="top" offset={15} formatter={visibleBarValue} className="fill-foreground text-[8px]" /></Bar></BarChart></ResponsiveContainer></DenseChartFrame></Panel>
      <Panel title="Debit / Credit Composition" className="border-success/20 bg-success/5 p-3 [&>div:first-child]:mb-2 lg:col-span-4"><ResponsiveContainer width="100%" height={220}><PieChart margin={{ left: isMobile ? 12 : 4, right: isMobile ? 12 : 4 }}><Pie data={composition} dataKey="value" nameKey="name" innerRadius="45%" outerRadius={isMobile ? "61%" : "66%"} labelLine={!isMobile} label={({ name, value }) => isMobile ? visibleChartValue(value) : `${name}: ${visibleChartValue(value)}`} className="cursor-pointer" onClick={(data) => openCompositionDrilldown(String(data.name).toLowerCase() === "credit" ? "credit" : "debit")}><Cell fill="var(--primary)" /><Cell fill="var(--success)" /></Pie><Tooltip contentStyle={tooltipStyle} formatter={(value: number) => money(value)} /><Legend wrapperStyle={{ fontSize: 10 }} /></PieChart></ResponsiveContainer></Panel>
      <Panel title="Net Balance by Profit Centre" className="border-warning/25 bg-warning/5 p-3 [&>div:first-child]:mb-2 lg:col-span-4"><DenseChartFrame minWidth={620}><ResponsiveContainer width="100%" height="100%"><BarChart data={leadingCentres} margin={{ top: 28, right: 12, left: 4 }} className="cursor-pointer"><CartesianGrid vertical={false} stroke="var(--chart-grid-line)" /><XAxis dataKey="short" tick={{ fontSize: 9 }} interval={0} angle={-18} height={48} /><YAxis tick={{ fontSize: 9 }} tickFormatter={(v) => chartValue(v)} /><Tooltip contentStyle={tooltipStyle} formatter={(value: number) => money(value)} /><Bar dataKey="net" name="Net balance" radius={[2, 2, 0, 0]} isAnimationActive={false} onClick={(data) => openCentreDrilldown(data as ZtbnCentreSummary, "net")}>{leadingCentres.map((item) => <Cell key={item.key} fill={item.net >= 0 ? "var(--success)" : "var(--destructive)"} />)}<LabelList dataKey="net" position="top" offset={6} formatter={visibleBarValue} className="fill-foreground text-[8px]" /></Bar></BarChart></ResponsiveContainer></DenseChartFrame></Panel>
    </div>

    <div className="mt-2 grid grid-cols-1 gap-2 lg:grid-cols-12">
      <Panel title="Top GL Accounts by Balance" className="p-3 [&>div:first-child]:mb-2 lg:col-span-4"><div className="space-y-1.5">{topGl.map((row) => { const width = Math.max(4, Math.abs(row.net) / Math.max(...topGl.map((item) => Math.abs(item.net)), 1) * 100); return <button key={row.id} type="button" onClick={() => setDetail(row)} className="w-full text-left"><div className="mb-1 flex justify-between gap-2 text-[10px]"><span className="truncate">{row.glCode} · {row.description}</span><span className="shrink-0 tabular-nums">{money(row.net)}</span></div><div className="h-1.5 overflow-hidden rounded-sm bg-muted"><div className="h-full rounded-sm bg-primary" style={{ width: `${width}%` }} /></div></button>; })}</div></Panel>
      <Panel title="Profit Centre Performance" className="p-3 [&>div:first-child]:mb-2 lg:col-span-4"><div className="max-h-56 overflow-auto"><table className="w-full text-[10px]"><thead className="sticky top-0 bg-card"><tr className="border-b"><th className="py-2 text-left">Profit centre</th><th className="text-right">Debit</th><th className="text-right">Credit</th><th className="text-right">Net</th></tr></thead><tbody>{leadingCentres.map((item) => <tr key={item.key} className="border-b last:border-0"><td className="max-w-40 truncate py-2" title={item.label}>{item.short}</td><td className="text-right tabular-nums">{money(item.debit)}</td><td className="text-right tabular-nums">{money(item.credit)}</td><td className={`text-right font-medium tabular-nums ${item.net < 0 ? "text-destructive" : "text-success"}`}>{money(item.net)}</td></tr>)}</tbody></table></div></Panel>
      <Panel title="Leading GL Debit vs Credit" className="p-3 [&>div:first-child]:mb-2 lg:col-span-4"><ResponsiveContainer width="100%" height={220}><BarChart data={topGl.slice(0, 6)} layout="vertical" margin={{ left: 8, right: 12 }} className="cursor-pointer"><XAxis type="number" tick={{ fontSize: 9 }} tickFormatter={(v) => `${(v / 1e7).toFixed(0)}`} /><YAxis type="category" dataKey="glCode" width={70} tick={{ fontSize: 9 }} /><Tooltip contentStyle={tooltipStyle} formatter={(value: number) => money(value)} /><Legend wrapperStyle={{ fontSize: 10 }} /><Bar dataKey="debit" name="Debit" fill="var(--kpi-1)" onClick={(row) => setDetail(row as ZtbnGlSummary)} /><Bar dataKey="credit" name="Credit" fill="var(--kpi-2)" onClick={(row) => setDetail(row as ZtbnGlSummary)} /></BarChart></ResponsiveContainer></Panel>
    </div>

    <div className="mt-2 grid grid-cols-1 gap-2 lg:grid-cols-12">
      <Panel title="Management Alerts" className="border-warning/20 bg-warning/5 p-3 [&>div:first-child]:mb-2 lg:col-span-5"><div className="grid grid-cols-2 gap-2">{alerts.map((alert) => <div key={alert.label} className={`rounded-md border p-2.5 ${alert.surface}`}><div className="flex items-center gap-2"><AlertTriangle className={`size-4 ${alert.tone}`} /><span className="text-[10px] text-foreground/70">{alert.label}</span></div><p className={`mt-1.5 text-lg font-semibold ${alert.tone}`}>{alert.value.toLocaleString("en-IN")}</p></div>)}</div></Panel>
      <Panel title="Leading GL Entries" className="border-accent-foreground/20 bg-accent/30 p-3 [&>div:first-child]:mb-2 lg:col-span-7" actions={<span className="text-[10px] text-muted-foreground">Top balances</span>}><div className="overflow-x-auto"><table className="w-full min-w-[650px] text-[10px]"><thead><tr className="border-b border-accent-foreground/20 bg-accent"><th className="px-2 py-2 text-left">GL Account</th><th className="px-2 text-left">Description</th><th className="px-2 text-right text-primary">Debit</th><th className="px-2 text-right text-success">Credit</th><th className="px-2 text-right text-warning-foreground">Net</th><th data-pdf-exclude className="px-2 text-center">Action</th></tr></thead><tbody>{topGl.slice(0, 6).map((row) => <tr key={row.id} className="border-b transition-colors hover:bg-accent/70 last:border-0"><td className="px-2 py-2 font-medium">{row.glCode}</td><td className="max-w-52 truncate px-2" title={row.description}>{row.description}</td><td className="bg-primary/5 px-2 text-right tabular-nums text-primary">{money(row.debit)}</td><td className="bg-success/5 px-2 text-right tabular-nums text-success">{money(row.credit)}</td><td className={`bg-warning/5 px-2 text-right font-medium tabular-nums ${row.net < 0 ? "text-destructive" : "text-success"}`}>{money(row.net)}</td><td data-pdf-exclude className="px-2 text-center"><Button type="button" variant="ghost" size="sm" className="h-7 text-[10px]" onClick={() => setDetail(row)}>View</Button></td></tr>)}</tbody></table></div></Panel>
    </div>
    </div>
    <DetailDialog row={detail} onClose={() => setDetail(null)} />
    <ChartDrilldownDialog drilldown={chartDrilldown} onClose={() => setChartDrilldown(null)} />
  </>;
}