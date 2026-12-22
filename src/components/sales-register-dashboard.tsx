import { groupBarLabel } from "@/lib/group-bar-label";
import { usePlantNames } from "@/hooks/use-plant-names";
import { fullInr } from "@/lib/format";
import { plantShort } from "@/lib/plant-names";
import { useId, useMemo, useState, type ReactNode } from "react";
import { OrderBookSubGroupChart } from "@/components/order-book-subgroup-chart";
import { ModelTypeCards } from "@/components/model-type-cards";
import { industryTotals, segmentTotals } from "@/lib/industry-name";
import { summarizeGroupsByDivision } from "@/lib/open-orders-groups";
import { FileText, IndianRupee, Receipt, Search, Users, BarChart3, FileSpreadsheet } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ComposedChart, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis, Legend } from "recharts";
import { downloadSalesRegisterExcel } from "@/lib/sales-register-export";
import { TINTS, type Tint } from "@/lib/card-tints";
import { Input } from "@/components/ui/input";
import { Table, TableBody, TableCell, TableFooter, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { TableAccessGate } from "@/components/table-access-gate";
import { toLah, buildSalesRegister, salesRegisterGroupRows, salesRegisterTrend, type SalesRegisterDateRange, type SalesRegisterRow } from "@/lib/sales-register";

const COLORS = ["#1f6fd1", "#0f9d8a", "#2e8b57", "#e08a1e", "#8e44ad", "#d64550", "#3a8dde", "#16a3b8", "#c0841a", "#5c6bc0"];
const cr = (v: number) => Math.round((v / 1e7) * 100) / 100;
const inr = (v: number) => `₹ ${Math.round(v).toLocaleString("en-IN")}`;

const CARD_TINTS: Tint[] = ["sky", "peach", "teal", "violet", "amber", "mint", "rose", "steel"];
const tintFor = (t: string) => CARD_TINTS[[...t.replace(/\bBusiness\b/g, "Sub Group 1").replace(/\bProduct Group\b/g, "Sub Group 2").replace(/\bLocation\b/g, "Sub Group 3")].reduce((a, c) => a + c.charCodeAt(0), 0) % CARD_TINTS.length]!;
function Card({ title, children, className = "", tint }: { title: string; children: ReactNode; className?: string; tint?: Tint }) {
  const st = TINTS[tint ?? tintFor(title)];
  return <section className={`flex min-w-0 flex-col rounded-xl border p-2 shadow-sm ${className}`} style={st}>
    <h2 className="mb-1 self-start border-b-2 pb-0.5 text-xs font-bold text-foreground" style={{ borderColor: st.borderColor }}>{title}</h2>
    <div className="min-h-0 flex-1">{children}</div>
  </section>;
}
const Empty = () => <div className="grid h-full min-h-[140px] place-items-center text-xs text-muted-foreground">No data yet</div>;

function Tile({ icon, label, value, tone }: { icon: ReactNode; label: string; value: string; tone: string }) {
  return <div className="flex min-w-0 items-center gap-2 rounded-xl border border-border bg-card px-3 py-2 shadow-sm" style={{ backgroundImage: `linear-gradient(135deg, color-mix(in oklab, ${tone} 12%, transparent), transparent)` }}>
    <div className="grid size-8 shrink-0 place-items-center rounded-full text-primary-foreground" style={{ background: tone }}>{icon}</div>
    <div className="min-w-0"><p className="truncate text-xs font-semibold text-foreground">{label}</p>
      <p className="truncate text-lg font-bold text-foreground">{value}</p></div>
  </div>;
}

function grad(id: string, horizontal = false) {
  return <defs>{COLORS.map((c, i) => <linearGradient key={i} id={`${id}-${i}`} x1="0" y1="0" x2={horizontal ? "1" : "0"} y2={horizontal ? "0" : "1"}>
    <stop offset="0%" style={{ stopColor: c, stopOpacity: 0.55 }} /><stop offset="55%" style={{ stopColor: c, stopOpacity: 0.9 }} />
    <stop offset="100%" style={{ stopColor: c, stopOpacity: 1 }} /></linearGradient>)}</defs>;
}

const shortPlant = (name: string) => { const rest = name.split(" ").slice(1).join(" ") || name; return rest.length > 14 ? `${rest.slice(0, 13)}…` : rest; };

function PlantColumns({ data }: { data: { name: string; value: number }[] }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  if (!data.length) return <Empty />;
  return <ResponsiveContainer width="100%" height={170}><BarChart data={data.map((d) => ({ ...d, value: cr(d.value) }))} margin={{ top: 16, left: -16, right: 4, bottom: 0 }}>{grad(id)}
    <CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--border)" />
    <XAxis dataKey="name" interval={0} tick={{ fontSize: 8, fontWeight: 600 }} tickFormatter={shortPlant} angle={-30} textAnchor="end" height={40} />
    <YAxis tick={{ fontSize: 9 }} /><Tooltip formatter={(v: number) => `₹ ${v} Cr`} />
    <Bar dataKey="value" radius={[3, 3, 0, 0]} maxBarSize={28}>
      {data.map((_, i) => <Cell key={i} fill={`url(#${id}-${i % COLORS.length})`} />)}
      <LabelList dataKey="value" position="top" formatter={(v: number) => groupBarLabel(v)} style={{ fontSize: 9, fill: "var(--primary)" }} /></Bar>
  </BarChart></ResponsiveContainer>;
}

function RankList({ data }: { data: { name: string; value: number }[] }) {
  if (!data.length) return <Empty />;
  const max = Math.max(...data.map((d) => d.value), 1);
  return <div className="text-[10px]"><p className="mb-1 text-right text-muted-foreground">₹ Cr</p>
    <ul className="space-y-1.5">{data.map((d, i) => <li key={d.name} className="grid grid-cols-[minmax(0,42%)_minmax(0,1fr)_auto] items-center gap-2" title={`${d.name}: ₹ ${cr(d.value)} Cr`}>
      <span className="truncate text-muted-foreground">{d.name}</span>
      <span className="h-2 rounded-full" style={{ width: `${Math.max(3, (d.value / max) * 100)}%`, background: `linear-gradient(90deg, ${COLORS[i % COLORS.length]}99, ${COLORS[i % COLORS.length]})` }} />
      <b className="text-right text-foreground">{cr(d.value).toFixed(2)}</b></li>)}</ul></div>;
}

function Donut({ data, total, showPercent = true, showBoth = false, size = 140 }: { data: { name: string; value: number }[]; total: number; showPercent?: boolean; showBoth?: boolean; size?: number }) {
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  if (!data.length) return <Empty />;
  return <div className="grid items-center gap-2" style={{ gridTemplateColumns: `minmax(0,${size}px) minmax(0,1fr)` }}>
    <div className="relative"><ResponsiveContainer width="100%" height={size}><PieChart>{grad(id)}
      <Pie data={data} dataKey="value" nameKey="name" innerRadius="62%" outerRadius="92%" paddingAngle={1} label={false} labelLine={false}>{data.map((_, i) => <Cell key={i} fill={`url(#${id}-${i % COLORS.length})`} />)}</Pie>
      <Tooltip formatter={(v: number) => `₹ ${cr(v)} Cr`} /></PieChart></ResponsiveContainer>
      <div className="pointer-events-none absolute inset-0 grid place-items-center text-center text-[10px] font-bold leading-tight text-foreground"><div>₹ {cr(total)} Cr<br /><span className="text-[8px] font-normal text-muted-foreground">Net Sales</span></div></div></div>
    {showBoth ? <ul className="min-w-0 space-y-1.5 text-[10px]">{data.map((d, i) => <li key={d.name} className="flex min-w-0 items-start gap-1" title={d.name}><span className="mt-1 size-2 shrink-0 rounded-full" style={{ background: COLORS[i % COLORS.length] }} /><span className="min-w-0 flex-1"><span className="block break-words leading-tight">{d.name}</span><b className="block tabular-nums">₹ {cr(d.value)} Cr</b></span></li>)}</ul> : <ul className="max-h-[140px] min-w-0 space-y-1 overflow-auto text-[10px]">{data.map((d, i) => <li key={d.name} className="flex min-w-0 items-center gap-1" title={d.name}><span className="size-2 shrink-0 rounded-full" style={{ background: COLORS[i % COLORS.length] }} /><span className="truncate">{d.name}</span> <b className="ml-auto shrink-0 pl-2">{showBoth ? `₹ ${cr(d.value)} Cr · ${total ? ((d.value / total) * 100).toFixed(1) : 0}%` : showPercent ? `${total ? ((d.value / total) * 100).toFixed(1) : 0}%` : `₹ ${cr(d.value)}`}</b></li>)}</ul>}
  </div>;
}

export function SalesRegisterDashboard({ rows: rawRows = [], range }: { rows?: SalesRegisterRow[]; range?: SalesRegisterDateRange | undefined }) {
  usePlantNames();
  const rows = rawRows;
  const a = useMemo(() => buildSalesRegister(rows), [rows]);
  const trend = useMemo(() => salesRegisterTrend(rows, range), [rows, range]);
  const main = useMemo(() => summarizeGroupsByDivision(salesRegisterGroupRows(rows, "mainGroup"), (r) => r.name), [rows]);
  const sub = useMemo(() => summarizeGroupsByDivision(salesRegisterGroupRows(rows, "subGroup"), (r) => r.name), [rows]);
  const sub2 = useMemo(() => summarizeGroupsByDivision(salesRegisterGroupRows(rows, "subGroup2"), (r) => r.name), [rows]);
  const sub3 = useMemo(() => summarizeGroupsByDivision(salesRegisterGroupRows(rows, "subGroup3"), (r) => r.name), [rows]);
  const industries = useMemo(() => industryTotals(rows, (r) => r.industry, (r) => r.netValue), [rows]);
  const salesMen = useMemo(() => industryTotals(rows, (r) => r.salesMan, (r) => r.netValue).slice(0, 10), [rows]);
  const segments = useMemo(() => segmentTotals(rows, (r) => r.segmentCode, (r) => r.segmentName, (r) => r.netValue), [rows]);
  const [q, setQ] = useState("");
  const [page, setPage] = useState(0);
  const [size, setSize] = useState(10);
  const filtered = rows.filter((r) => !q || [r.customerName, r.invoiceNo, r.billingDocument, r.material].some((v) => v.toLowerCase().includes(q.toLowerCase())));
  const pages = Math.max(1, Math.ceil(filtered.length / size));
  const has = rows.length > 0;
  const sum = (k: "billedQty" | "netValue" | "invoiceValue" | "cgst" | "sgst" | "igst") => filtered.reduce((s, r) => s + r[k], 0);
  const channels = [...new Set(rows.map((r) => r.channelCode || r.channel))];
  const heads = ["#", "Bill. Date", "Bill. Doc. No", "Invoice No", "Customer Name", "Industry Name", "Segment", "Distribution Channel", "Plant", "Plant Short Name", "Profit Center", "Main Group / Business", "Material Description", "Billed Qty", "Net Value (₹)", "Invoice Value (₹)", "CGST (₹)", "SGST (₹)", "IGST (₹)", "Posting Status"];
  const R = "text-right tabular-nums whitespace-nowrap";

  return <div className="space-y-3">
    <div data-pdf-block className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Tile icon={<IndianRupee className="size-5" />} label="Sales Invoices" value={has ? String(a.documents) : "—"} tone="var(--chart-1)" />
      <Tile icon={<FileText className="size-5" />} label="Net Value" value={has ? `₹ ${Math.round(a.totalNet / 1e7).toLocaleString("en-IN")} Cr` : "—"} tone="var(--chart-2)" />
      <Tile icon={<Users className="size-5" />} label="Unique Customers" value={has ? String(a.customers) : "—"} tone="var(--chart-4)" />
      <Tile icon={<Receipt className="size-5" />} label="LAH" value={has ? Math.round(toLah(a.totalAh)).toLocaleString("en-IN") : "—"} tone="var(--chart-3)" />
    </div>
    <div data-pdf-block className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <Card title="Distribution Channel"><Donut data={a.byChannel} total={a.totalNet} showBoth /></Card>
      <Card title="Top 10 Customers"><RankList data={a.topCustomers} /></Card>
      <Card title="Top 10 Profit Centres"><RankList data={a.topProfitCenters} /></Card>
      <Card title="Top 10 Materials"><RankList data={a.topMaterials} /></Card>
    </div>
    <div data-pdf-block className="grid grid-cols-1 gap-3 lg:grid-cols-3">
      <Card title="Sales by Plant (Top 10)"><PlantColumns data={a.byPlant} /></Card>
      <div className="min-w-0 lg:col-span-2"><Card title="Sales by Main Group">{has ? <OrderBookSubGroupChart groups={main.groups} divisions={main.divisions} groupLabel="Main Group" /> : <Empty />}</Card></div>
    </div>
    <div data-pdf-block className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {([["Business", sub], ["Product Group", sub2], ["Location", sub3]] as const).map(([label, g]) => <Card key={label} title={`Sales by ${label}`}>{g.groups.length ? <OrderBookSubGroupChart groups={g.groups} divisions={g.divisions} groupLabel={label} /> : <Empty />}</Card>)}
    </div>
    {(industries.length > 0 || segments.length > 0 || salesMen.length > 0) && <div data-pdf-block className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {salesMen.length > 0 && <Card title="Top 10 Sales Men"><div className="max-h-[260px] overflow-auto"><RankList data={salesMen} /></div></Card>}
      {industries.length > 0 && <Card title="Top 10 Industry Name"><div className="max-h-[260px] overflow-auto"><RankList data={industries.slice(0, 10)} /></div></Card>}
      {segments.length > 0 && <Card title="Segment"><Donut data={segments} total={segments.reduce((s, d) => s + d.value, 0)} showPercent={false} size={110} /></Card>}
    </div>}
    <div data-pdf-block><ModelTypeCards rows={rows.map((r) => ({ model: r.model, type: r.productType, amount: r.netValue, ah: r.totalAh }))} /></div>
    <div data-pdf-block className="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <Card title={`Dispatches (${trend.granularity[0]!.toUpperCase()}${trend.granularity.slice(1)})`}>{trend.points.length ? <ResponsiveContainer width="100%" height={150}><BarChart data={trend.points.map((d) => ({ ...d, net: cr(d.net) }))} margin={{ top: 16, left: -16, right: 4, bottom: 0 }}>
        {grad("sr-trend")}<CartesianGrid vertical={false} strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis dataKey="name" tick={{ fontSize: 9 }} /><YAxis tick={{ fontSize: 9 }} /><Tooltip formatter={(v: number) => [`₹ ${v} Cr`, "Net Value"]} />
        <Bar dataKey="net" name="Net Value" radius={[3, 3, 0, 0]} maxBarSize={32}>{trend.points.map((_, i) => <Cell key={i} fill={`url(#sr-trend-${i % COLORS.length})`} />)}
          <LabelList dataKey="net" position="top" formatter={(v: number) => groupBarLabel(v)} style={{ fontSize: 9, fill: "var(--primary)" }} /></Bar>
      </BarChart></ResponsiveContainer> : <Empty />}</Card>
      <Card title="Tax Breakdown">{a.tax.length ? <ResponsiveContainer width="100%" height={150}><BarChart data={a.tax.map((t) => ({ week: t.week, cgst: cr(t.cgst), sgst: cr(t.sgst), igst: cr(t.igst)}))}>
        {grad("sr-tax")}<XAxis dataKey="week" tick={{ fontSize: 9 }} /><YAxis tick={{ fontSize: 9 }} /><Tooltip /><Legend wrapperStyle={{ fontSize: 10 }} />
        {([["cgst", 0], ["sgst", 3], ["igst", 4]] as const).map(([k, c]) => <Bar key={k} dataKey={k} name={k.toUpperCase()} stackId="t" fill={`url(#sr-tax-${c})`} />)}
      </BarChart></ResponsiveContainer> : <Empty />}</Card>
    </div>
    <TableAccessGate screenKey="sd.dispatches"><section data-pdf-exclude className="rounded-xl border border-border bg-card shadow-sm">
      <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 border-b border-border px-3 py-2">
        <h2 className="flex min-w-0 items-center gap-2 truncate text-xs font-semibold"><BarChart3 className="size-4 shrink-0 text-primary" />Dispatches Details</h2>
        <div className="flex items-center gap-2">
          <button type="button" disabled={!filtered.length} onClick={() => void downloadSalesRegisterExcel(filtered)} className="btn-export inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-semibold disabled:opacity-40"><FileSpreadsheet className="size-3.5" />Excel</button>
          <div className="relative"><Search className="absolute left-2 top-2 size-3.5 text-muted-foreground" /><Input value={q} onChange={(e) => { setQ(e.target.value); setPage(0); }} placeholder="Search customer, invoice no, material..." className="h-8 w-56 pl-7 text-xs" /></div>
        </div>
      </div>
      <Table>
        <TableHeader className="bg-primary/5"><TableRow>{heads.map((h) => <TableHead key={h} className="h-9 whitespace-nowrap text-[10px] font-semibold text-primary">{h}</TableHead>)}</TableRow></TableHeader>
        <TableBody>{filtered.length ? filtered.slice(page * size, page * size + size).map((r, ri) => {
          const ch = r.channelCode || r.channel; const ci = Math.max(0, channels.indexOf(ch));
          return <TableRow key={r.billingDocument + r.invoiceNo + r.material + ri} className="text-[11px]">
            <TableCell>{page * size + ri + 1}</TableCell>
            <TableCell className="whitespace-nowrap">{r.billingDate}</TableCell>
            <TableCell className="whitespace-nowrap font-medium text-primary">{r.billingDocument}</TableCell>
            <TableCell className="whitespace-nowrap">{r.invoiceNo}</TableCell>
            <TableCell className="whitespace-nowrap">{r.customerName}</TableCell>
            <TableCell className="whitespace-nowrap">{r.industry || ""}</TableCell>
            <TableCell className="whitespace-nowrap">{r.segmentName || r.segmentCode || "—"}</TableCell>
            <TableCell className="whitespace-nowrap font-medium"><span className="inline-flex items-center gap-1.5"><span className="size-2.5 shrink-0 rounded-sm" style={{ background: COLORS[ci % COLORS.length] }} />{r.channelCode && r.channel ? `${r.channelCode} — ${r.channel}` : r.channel || r.channelCode || "—"}</span></TableCell>
            <TableCell className="whitespace-nowrap">{r.plant}</TableCell><TableCell className="whitespace-nowrap">{plantShort(r.plant, r.descs?.["plantShort"])}</TableCell>
            <TableCell className="whitespace-nowrap">{r.profitCenter}</TableCell>
            <TableCell className="whitespace-nowrap">{`${r.mainGroup} / ${r.subGroup}`}</TableCell>
            <TableCell className="min-w-56">{r.material}</TableCell>
            <TableCell className={R}>{(r.billedQty).toLocaleString("en-IN", { maximumFractionDigits: 3 })}</TableCell>
            <TableCell className={R}>{fullInr(r.netValue)}</TableCell><TableCell className={R}>{fullInr(r.invoiceValue)}</TableCell>
                        <TableCell className={R}>{fullInr(r.cgst)}</TableCell>
            <TableCell className={R}>{fullInr(r.sgst)}</TableCell>
            <TableCell className={R}>{fullInr(r.igst)}</TableCell>
            <TableCell><span className={`rounded px-2 py-0.5 ${r.status === "Posted" ? "bg-chart-2/15 font-semibold text-chart-2" : "bg-chart-4/20 font-semibold text-foreground"}`}>{r.status}</span></TableCell>
          </TableRow>;
        }) : <TableRow><TableCell colSpan={heads.length} className="h-24 text-center text-muted-foreground">No Dispatches data for these filters yet — run Sync in SAP API Settings.</TableCell></TableRow>}</TableBody>
        {filtered.length > 0 && <TableFooter><TableRow className="border-t-2 border-border bg-muted text-[11px] font-semibold">
          <TableCell colSpan={13}>Total ({filtered.length} lines)</TableCell>
          <TableCell className={R}>{(sum("billedQty")).toLocaleString("en-IN", { maximumFractionDigits: 3 })}</TableCell>
          <TableCell className={R}>{fullInr(sum("netValue"))}</TableCell><TableCell className={R}>{fullInr(sum("invoiceValue"))}</TableCell>
                    <TableCell className={R}>{fullInr(sum("cgst"))}</TableCell>
          <TableCell className={R}>{fullInr(sum("sgst"))}</TableCell>
          <TableCell className={R}>{fullInr(sum("igst"))}</TableCell>
          <TableCell />
        </TableRow></TableFooter>}
      </Table>
      <div className="flex flex-wrap items-center gap-2 border-t border-border px-3 py-2 text-xs">
        <span>Rows</span>
        <select value={size} onChange={(e) => { setSize(Number(e.target.value)); setPage(0); }} className="rounded border border-border bg-background px-1 py-0.5">{[10, 25, 50].map((s) => <option key={s} value={s}>{s}</option>)}</select>
        <span className="text-muted-foreground">Showing {filtered.length ? page * size + 1 : 0}–{Math.min(filtered.length, page * size + size)} of {filtered.length}</span>
        <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)} className="btn-soft rounded-md px-2 py-0.5 disabled:opacity-40">Previous</button>
        <span>{page + 1} / {pages}</span>
        <button type="button" disabled={page >= pages - 1} onClick={() => setPage(page + 1)} className="btn-soft rounded-md px-2 py-0.5 disabled:opacity-40">Next</button>
      </div>
    </section></TableAccessGate>
  </div>;
}
