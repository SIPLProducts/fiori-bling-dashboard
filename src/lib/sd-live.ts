import { supabase } from "@/integrations/supabase/client";
import { loadSalesCursorPages, type SalesCursor } from "./sales-cursor-pages";

/** One document line from zfisales_detail, client-safe. */
export type SdLine = {
  docNo: string;
  docItem: string;
  postingDate: string;
  month: string;
  fiscalYear: string;
  plant: string;
  gl: string;
  glName: string;
  companyCode: string;
  customer: string;
  customerName: string;
  customerProfile: string;
  profitCtr: string;
  profitCtrName: string;
  materialProfitCtr?: string;
  materialProfitCtrName?: string;
  pcShortName: string;
  mainGroup: string;
  subGroup: string;
  /** SAP PCGRP2 / PCGRP3. */
  subGroup2: string;
  subGroup3: string;
  newRepl: string;
  salesType: string;
  segment: string;
  businessSegment: string;
  material: string;
  materialDesc: string;
  productGroup: string;
  model: string;
  productRange: string;
  productType: string;
  divisionName: string;
  industryName: string;
  /** SAP BRTXT (Industry Name), stored in the branch column. */
  industryText: string;
  /** SAP BRSCH (Segment code), stored in the industry column. */
  segmentCode: string;
  segmentName?: string;
  countryName: string;
  salesOrder: string;
  salesZone: string;
  salesRepName: string;
  incoterms: string;
  usageDesc: string;
  unit: string;
  quantity: number;
  ah: number;
  totalAh: number;
  amount: number;
};

const COLUMNS =
  "doc_no, doc_item, posting_date, month, fiscal_year, plant, gl, gl_name, company_code, customer, customer_name, customer_profile, profit_ctr, profit_ctr_name, material_profit_ctr, material_profit_ctr_name, pc_short_name, main_group, sub_group, mngrp1, pcgrp1, pcgrp2, pcgrp3, new_repl, sales_type, segment, material, material_desc, product_group, model, product_range, product_type, division_name, industry_name, branch, industry, country_name, sales_order, sales_zone, sales_rep_name, incoterms, usage_desc, unit, quantity, ah, total_ah, amount, business_segment, customer_group";

const PAGE = 1000;
/** How many page requests run at once; keeps the first paint fast on 30k+ lines. */
const CONCURRENCY = 8;
const CONSISTENCY_ATTEMPTS = 3;

type Row = Record<string, unknown>;
const s = (v: unknown) => (v == null ? "" : String(v));
const n = (v: unknown) => Number(v ?? 0);

/** Parse numeric SAP/database values consistently, including CSV-style commas. */
export const salesNumber = (value: unknown): number => {
  const parsed = Number(String(value ?? 0).replace(/,/g, ""));
  return Number.isFinite(parsed) ? parsed : 0;
};

/** The one shared rowset used by both AH summary tiles. */
export function qualifyingTotalAhRows(rows: SdLine[]): SdLine[] {
  return rows.filter((row) => salesNumber(row.totalAh) > 0);
}

export type SdDatasetMarker = {
  count: number;
  latestUpdatedAt: string;
};

const sameMarker = (left: SdDatasetMarker, right: SdDatasetMarker) =>
  left.count === right.count && left.latestUpdatedAt === right.latestUpdatedAt;

type ConsistentPageOptions<T> = {
  readMarker: () => Promise<SdDatasetMarker>;
  readPage: (from: number) => Promise<T[]>;
  rowKey: (row: T) => string;
  pageSize?: number;
  concurrency?: number;
  maxAttempts?: number;
};

/**
 * Loads one complete dataset version. If rows change while offset pages are in
 * flight, the mixed result is discarded and the now-complete version is read.
 */
export async function loadConsistentPagedRows<T>({
  readMarker,
  readPage,
  rowKey,
  pageSize = PAGE,
  concurrency = CONCURRENCY,
  maxAttempts = CONSISTENCY_ATTEMPTS,
}: ConsistentPageOptions<T>): Promise<T[]> {
  for (let attempt = 0; attempt < maxAttempts; attempt += 1) {
    const before = await readMarker();
    const offsets = Array.from(
      { length: Math.ceil(before.count / pageSize) },
      (_, index) => index * pageSize,
    );
    const pages: T[][] = [];
    for (let i = 0; i < offsets.length; i += concurrency) {
      const batch = offsets.slice(i, i + concurrency);
      pages.push(...(await Promise.all(batch.map((from) => readPage(from)))));
    }

    const after = await readMarker();
    const rows = pages.flat();
    const uniqueKeys = new Set(rows.map(rowKey));
    if (sameMarker(before, after) && rows.length === before.count && uniqueKeys.size === rows.length) {
      return rows;
    }
  }
  throw new Error("Sales data changed while loading. Please retry after the current sync completes.");
}

async function readActiveMarker(): Promise<SdDatasetMarker> {
  const [countResult, latestResult] = await Promise.all([
    supabase
      .from("zfisales_detail")
      .select("id", { count: "exact", head: true })
      .eq("is_active_snapshot", true),
    supabase
      .from("zfisales_detail")
      .select("updated_at")
      .eq("is_active_snapshot", true)
      .order("updated_at", { ascending: false })
      .limit(1)
      .maybeSingle(),
  ]);
  if (countResult.error) throw countResult.error;
  if (latestResult.error) throw latestResult.error;
  return {
    count: countResult.count ?? 0,
    latestUpdatedAt: latestResult.data?.updated_at ?? "",
  };
}

async function fetchCursorPage(cursor: SalesCursor | null, lower?: string, upper?: string): Promise<Row[]> {
  let query = supabase
    .from("zfisales_detail")
    .select(`id, ${COLUMNS}`)
    .eq("is_active_snapshot", true)
    .order("id", { ascending: true })
    .limit(PAGE);
  if (cursor) query = query.gt("id", cursor.id);
  else if (lower) query = query.gte("id", lower);
  if (upper) query = query.lt("id", upper);
  const { data, error } = await query;
  if (error) throw error;
  return (data ?? []) as unknown as Row[];
}

/** Live posting lines straight from the sales table, paged in parallel. */
export async function fetchSdLines(): Promise<SdLine[]> {
  const rows: SdLine[] = [];
  // Disjoint UUID ranges keep requests bounded and parallel without deep offsets.
  const bounds = Array.from({ length: 8 }, (_, i) => `${(i * 2).toString(16)}0000000-0000-0000-0000-000000000000`);
  let cursors: (SalesCursor | null)[] = bounds.map(() => null);
  let done = bounds.map(() => false);
  const loadedRows = await loadSalesCursorPages({
    readMarker: async () => {
      const marker = await readActiveMarker();
      cursors = bounds.map(() => null);
      done = bounds.map(() => false);
      return marker;
    },
    readPage: async () => (await Promise.all(bounds.map(async (lower, i) => {
      if (done[i]) return [];
      const page = await fetchCursorPage(cursors[i] ?? null, lower, bounds[i + 1]);
      const last = page[page.length - 1];
      if (last) cursors[i] = { id: s(last["id"]), date: last["posting_date"] == null ? null : s(last["posting_date"]) };
      else done[i] = true;
      return page;
    }))).flat(),
    cursorOf: (row) => ({ date: row["posting_date"] == null ? null : s(row["posting_date"]), id: s(row["id"]) }),
  });
  // Keep chronological report order without sorting large database rows per page.
  loadedRows.sort((a, b) => {
    const ad = s(a["posting_date"]), bd = s(b["posting_date"]);
    return (!ad && bd ? 1 : ad && !bd ? -1 : ad.localeCompare(bd)) || s(a["id"]).localeCompare(s(b["id"]));
  });

  for (const r of loadedRows) {
      rows.push({
        docNo: s(r["doc_no"]),
        docItem: s(r["doc_item"]),
        postingDate: s(r["posting_date"]),
        month: s(r["month"]),
        fiscalYear: s(r["fiscal_year"]),
        plant: s(r["plant"]),
        gl: s(r["gl"]),
        glName: s(r["gl_name"]),
        companyCode: s(r["company_code"]),
        customer: s(r["customer"]),
        customerName: s(r["customer_name"]),
        customerProfile: s(r["customer_profile"]),
        profitCtr: s(r["profit_ctr"]),
        profitCtrName: s(r["profit_ctr_name"]),
        materialProfitCtr: s(r["material_profit_ctr"]),
        materialProfitCtrName: s(r["material_profit_ctr_name"]),
        pcShortName: s(r["pc_short_name"]),
        mainGroup: s(r["mngrp1"]) || s(r["main_group"]),
        subGroup: s(r["pcgrp1"]) || s(r["sub_group"]),
        subGroup2: s(r["pcgrp2"]),
        subGroup3: s(r["pcgrp3"]),
        newRepl: s(r["new_repl"]),
        salesType: s(r["sales_type"]),
        segment: s(r["segment"]),
        businessSegment: s(r["customer_group"]) || s(r["business_segment"]),
        material: s(r["material"]),
        materialDesc: s(r["material_desc"]),
        productGroup: s(r["product_group"]),
        model: s(r["model"]),
        productRange: s(r["product_range"]),
        productType: s(r["product_type"]),
        divisionName: s(r["division_name"]),
        industryName: s(r["industry_name"]),
        industryText: s(r["branch"]),
        segmentCode: s(r["industry"]),
        countryName: s(r["country_name"]),
        salesOrder: s(r["sales_order"]),
        salesZone: s(r["sales_zone"]),
        salesRepName: s(r["sales_rep_name"]),
        incoterms: s(r["incoterms"]),
        usageDesc: s(r["usage_desc"]),
        unit: s(r["unit"]),
        quantity: n(r["quantity"]),
        ah: n(r["ah"]),
        totalAh: n(r["total_ah"]),
        amount: n(r["amount"]),
      });
  }
  return rows;
}

export type SdFilters = {
  from: string;
  to: string;
  fiscalYears: string[];
  quarters: string[];
  plants: string[];
  profitCentres: string[];
  segments: string[];
  customers: string[];
  search: string;
};

export const emptySdFilters: SdFilters = {
  from: "",
  to: "",
  fiscalYears: [],
  quarters: [],
  plants: [],
  profitCentres: [],
  segments: [],
  customers: [],
  search: "",
};

export function fiscalQuarter(postingDate: string): string {
  const month = Number(postingDate.slice(5, 7));
  if (month >= 4 && month <= 6) return "Q1";
  if (month >= 7 && month <= 9) return "Q2";
  if (month >= 10 && month <= 12) return "Q3";
  if (month >= 1 && month <= 3) return "Q4";
  return "";
}

/** SAP fiscal-year key: 2026 means 1 Apr 2026 through 31 Mar 2027. */
export function fiscalYearForDate(postingDate: string): string {
  const year = Number(postingDate.slice(0, 4));
  const month = Number(postingDate.slice(5, 7));
  if (!Number.isFinite(year) || month < 1 || month > 12) return "";
  return String(month >= 4 ? year : year - 1);
}

export function currentFiscalYear(date = new Date()): string {
  const month = date.getMonth() + 1;
  return String(month >= 4 ? date.getFullYear() : date.getFullYear() - 1);
}

/** Current April–March fiscal year and its elapsed local-date window. */
export function currentFiscalYearRange(date = new Date()) {
  const fiscalYear = currentFiscalYear(date);
  return {
    fiscalYear,
    from: `${fiscalYear}-04-01`,
    to: localIsoDate(date),
  };
}

export function currentSdFilters(date = new Date()): SdFilters {
  return {
    ...emptySdFilters,
    fiscalYears: [currentFiscalYear(date)],
  };
}

export function fiscalYearsForDateRange(from: string, to: string): string[] {
  if (!from && !to) return [currentFiscalYear()];
  const startYear = Number(fiscalYearForDate(from || to));
  const endYear = Number(fiscalYearForDate(to || from));
  if (!Number.isFinite(startYear) || !Number.isFinite(endYear)) return [];
  const first = Math.min(startYear, endYear);
  const last = Math.max(startYear, endYear);
  return Array.from({ length: last - first + 1 }, (_, index) => String(first + index));
}

/** Compact April–March label named for the calendar year in which the period ends. */
export function shortFiscalYearLabel(fiscalYear: string): string {
  const startYear = Number(fiscalYear);
  if (!Number.isFinite(startYear)) return "";
  return `FY${String(startYear + 1).slice(-2)}`;
}

export function localIsoDate(date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export type QuarterSummary = {
  quarter: "Q1" | "Q2" | "Q3" | "Q4";
  fiscalYear: string;
  status: "complete" | "partial" | "outside";
  statusLabel: string;
  recordCount: number;
  amount: number;
  baselineAmount: number | null;
  changePct: number | null;
  comparisonLabel: string;
  varianceAmount: number | null;
  periodLabel: string;
  comparisonMode: "qoq" | "yoy";
  trend: { label: string; value: number; count: number }[];
  yearTrends: { fiscalYear: string; points: { label: string; value: number; count: number }[] }[];
};

const FISCAL_QUARTER_ORDER = ["Q1", "Q2", "Q3", "Q4"] as const;

function quarterRows(rows: SdLine[], fiscalYear: string, quarter: string): SdLine[] {
  return rows.filter(
    (row) => fiscalYearForDate(row.postingDate) === fiscalYear && fiscalQuarter(row.postingDate) === quarter,
  );
}

function quarterAmount(rows: SdLine[], fiscalYear: string, quarter: string): number | null {
  const matching = quarterRows(rows, fiscalYear, quarter);
  return matching.length ? matching.reduce((sum, row) => sum + row.amount, 0) : null;
}

function utcDate(value: string): Date | null {
  const parsed = new Date(`${value}T00:00:00Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function isoDate(value: Date): string {
  return value.toISOString().slice(0, 10);
}

function fiscalQuarterBounds(fiscalYear: string, quarter: (typeof FISCAL_QUARTER_ORDER)[number]) {
  const year = Number(fiscalYear);
  const starts = {
    Q1: [year, 3, 1],
    Q2: [year, 6, 1],
    Q3: [year, 9, 1],
    Q4: [year + 1, 0, 1],
  } as const;
  const [startYear, startMonth, startDay] = starts[quarter];
  const start = new Date(Date.UTC(startYear, startMonth, startDay));
  const end = new Date(Date.UTC(startYear, startMonth + 3, 0));
  return { start, end };
}

function formatDayMonth(value: Date): string {
  return value.toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });
}

function quarterSelectionStatus(
  fiscalYear: string,
  quarter: (typeof FISCAL_QUARTER_ORDER)[number],
  from = "",
  to = "",
) {
  const bounds = fiscalQuarterBounds(fiscalYear, quarter);
  const selectedFrom = utcDate(from);
  const selectedTo = utcDate(to);
  const intersectionStart = selectedFrom && selectedFrom > bounds.start ? selectedFrom : bounds.start;
  const intersectionEnd = selectedTo && selectedTo < bounds.end ? selectedTo : bounds.end;
  if (intersectionStart > intersectionEnd) {
    return { status: "outside" as const, statusLabel: "Outside selected range", intersectionStart, intersectionEnd };
  }
  const partial = intersectionStart > bounds.start || intersectionEnd < bounds.end;
  const statusLabel = partial
    ? intersectionStart.getTime() === bounds.start.getTime()
      ? `Partial (Through ${formatDayMonth(intersectionEnd)})`
      : `Partial (${formatDayMonth(intersectionStart)}–${formatDayMonth(intersectionEnd)})`
    : "";
  return { status: partial ? "partial" as const : "complete" as const, statusLabel, intersectionStart, intersectionEnd };
}

function elapsedBaselineAmount(
  rows: SdLine[],
  sourceFiscalYear: string,
  sourceQuarter: (typeof FISCAL_QUARTER_ORDER)[number],
  baselineFiscalYear: string,
  baselineQuarter: (typeof FISCAL_QUARTER_ORDER)[number],
  start: Date,
  end: Date,
): number | null {
  const sourceBounds = fiscalQuarterBounds(sourceFiscalYear, sourceQuarter);
  const startOffset = Math.floor((start.getTime() - sourceBounds.start.getTime()) / 86_400_000);
  const endOffset = Math.floor((end.getTime() - sourceBounds.start.getTime()) / 86_400_000);
  const baselineBounds = fiscalQuarterBounds(baselineFiscalYear, baselineQuarter);
  const baselineStart = new Date(baselineBounds.start.getTime() + startOffset * 86_400_000);
  const baselineEnd = new Date(Math.min(
    baselineBounds.end.getTime(),
    baselineBounds.start.getTime() + endOffset * 86_400_000,
  ));
  const matching = quarterRows(rows, baselineFiscalYear, baselineQuarter).filter((row) => {
    const date = utcDate(row.postingDate);
    return date != null && date >= baselineStart && date <= baselineEnd;
  });
  return matching.length ? matching.reduce((sum, row) => sum + row.amount, 0) : null;
}

const QUARTER_MONTHS: Record<(typeof FISCAL_QUARTER_ORDER)[number], number[]> = {
  Q1: [4, 5, 6],
  Q2: [7, 8, 9],
  Q3: [10, 11, 12],
  Q4: [1, 2, 3],
};

const QUARTER_PERIODS: Record<(typeof FISCAL_QUARTER_ORDER)[number], string> = {
  Q1: "Apr–Jun",
  Q2: "Jul–Sep",
  Q3: "Oct–Dec",
  Q4: "Jan–Mar",
};

function dateRangeMonths(rows: SdLine[], from = "", to = ""): number {
  const dates = rows.map((row) => row.postingDate).filter(Boolean).sort();
  const start = new Date(from || dates[0] || "");
  const end = new Date(to || dates.at(-1) || "");
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  return (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + end.getUTCMonth() - start.getUTCMonth() + 1;
}

const MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function quarterTrend(rows: SdLine[], quarter: (typeof FISCAL_QUARTER_ORDER)[number]): { label: string; value: number; count: number }[] {
  const months = QUARTER_MONTHS[quarter];
  return months.map((month) => {
    const monthRows = rows.filter((row) => Number(row.postingDate.slice(5, 7)) === month);
    return {
      label: MONTH_LABELS[month - 1] ?? String(month).padStart(2, "0"),
      value: monthRows.reduce((sum, row) => sum + row.amount, 0),
      count: monthRows.length,
    };
  });
}

/** Build visible fiscal-quarter totals and their requested QoQ/YoY baselines. */
export function buildQuarterSummaries(
  activeRows: SdLine[],
  comparisonRows: SdLine[],
  fiscalYears: string[],
  selectedQuarters: string[],
  dateRange: { from?: string; to?: string } = {},
): QuarterSummary[] {
  const visible = FISCAL_QUARTER_ORDER.filter(
    (quarter) => !selectedQuarters.length || selectedQuarters.includes(quarter),
  );
  const inferredYears = activeRows.map((row) => fiscalYearForDate(row.postingDate)).filter(Boolean);
  const years = [...new Set(fiscalYears.length ? fiscalYears : inferredYears)].sort((a, b) => a.localeCompare(b));
  const currentYear = years.at(-1) ?? "";
  const comparisonMode: "qoq" | "yoy" = fiscalYears.length > 1 || (!fiscalYears.length && dateRangeMonths(activeRows, dateRange.from, dateRange.to) >= 18)
    ? "yoy"
    : "qoq";

  return visible.map((quarter) => {
    const quarterRowsByYear = years.map((fiscalYear) => ({
      fiscalYear,
      rows: quarterRows(activeRows, fiscalYear, quarter),
    }));
    const summaryYear = quarterRowsByYear
      .filter(({ rows }) => rows.reduce((sum, row) => sum + row.amount, 0) !== 0)
      .at(-1)?.fiscalYear ?? currentYear;
    const currentRows = summaryYear ? quarterRows(activeRows, summaryYear, quarter) : [];
    const amount = currentRows.reduce((sum, row) => sum + row.amount, 0);
    const baselineYear = years.filter((year) => year < summaryYear).at(-1) ?? "";
    const selection = summaryYear
      ? quarterSelectionStatus(summaryYear, quarter, dateRange.from, dateRange.to)
      : { status: "outside" as const, statusLabel: "Outside selected range", intersectionStart: new Date(0), intersectionEnd: new Date(0) };
    let baselineAmount: number | null = null;
    let comparisonLabel = "No comparison";

    if (selection.status === "outside") {
      comparisonLabel = "Outside selected range";
    } else if (summaryYear && comparisonMode === "yoy" && baselineYear) {
      baselineAmount = selection.status === "partial"
        ? elapsedBaselineAmount(comparisonRows, summaryYear, quarter, baselineYear, quarter, selection.intersectionStart, selection.intersectionEnd)
        : quarterAmount(comparisonRows, baselineYear, quarter);
      comparisonLabel = `vs FY ${baselineYear}–${String(Number(baselineYear) + 1).slice(-2)} ${quarter}`;
    } else if (summaryYear && comparisonMode === "qoq") {
      const quarterIndex = FISCAL_QUARTER_ORDER.indexOf(quarter);
      const previousQuarter = FISCAL_QUARTER_ORDER[(quarterIndex + 3) % 4];
      const previousYear = quarter === "Q1" ? String(Number(summaryYear) - 1) : summaryYear;
      baselineAmount = previousQuarter
        ? selection.status === "partial"
          ? elapsedBaselineAmount(comparisonRows, summaryYear, quarter, previousYear, previousQuarter, selection.intersectionStart, selection.intersectionEnd)
          : quarterAmount(comparisonRows, previousYear, previousQuarter)
        : null;
      comparisonLabel = baselineAmount == null || !previousQuarter
        ? "Starting baseline"
        : quarter === "Q1" ? "vs Prior FY Q4" : `vs ${previousQuarter}`;
      if (selection.status === "partial" && baselineAmount != null && previousQuarter) {
        comparisonLabel = `${comparisonLabel} · same elapsed days`;
      }
    }

    const validBaselineAmount = baselineAmount != null && baselineAmount !== 0 ? baselineAmount : null;

    return {
      quarter,
      fiscalYear: summaryYear,
      status: selection.status,
      statusLabel: selection.statusLabel,
      recordCount: currentRows.length,
      amount,
      baselineAmount,
      changePct: validBaselineAmount != null ? ((amount - validBaselineAmount) / Math.abs(validBaselineAmount)) * 100 : null,
      comparisonLabel,
      varianceAmount: validBaselineAmount != null ? amount - validBaselineAmount : null,
      periodLabel: QUARTER_PERIODS[quarter],
      comparisonMode,
      trend: quarterTrend(currentRows, quarter),
      yearTrends: (fiscalYears.length > 1 ? years.slice(-2) : [currentYear])
        .filter(Boolean)
        .map((fiscalYear) => ({
          fiscalYear,
          points: quarterTrend(quarterRows(activeRows, fiscalYear, quarter), quarter),
        })),
    };
  }).filter((summary) => summary.yearTrends.some((trend) =>
    trend.points.reduce((sum, point) => sum + point.value, 0) !== 0,
  ));
}

export function applySdFilters(rows: SdLine[], f: SdFilters): SdLine[] {
  const term = f.search.trim().toLowerCase();
  const inList = (list: string[], value: string) => !list.length || list.includes(value);
  return rows.filter((r) => {
    if (f.from && r.postingDate && r.postingDate < f.from) return false;
    if (f.to && r.postingDate && r.postingDate > f.to) return false;
    if (!inList(f.fiscalYears, fiscalYearForDate(r.postingDate))) return false;
    if (!inList(f.quarters, fiscalQuarter(r.postingDate))) return false;
    if (!inList(f.plants, r.plant)) return false;
    if (
      f.profitCentres.length &&
      !f.profitCentres.some((value) =>
        [r.profitCtr, r.profitCtrName, r.pcShortName].filter(Boolean).includes(value),
      )
    )
      return false;
    // profit centre filter values are PRCTR codes (labels show "PRCTR — LTEXT")
    if (!inList(f.segments, r.businessSegment)) return false;
    if (!inList(f.customers, r.customerName || r.customer)) return false;
    if (
      term &&
      ![r.docNo, r.customer, r.customerName, r.material, r.materialDesc, r.salesOrder, r.model]
        .join(" ")
        .toLowerCase()
        .includes(term)
    )
      return false;
    return true;
  });
}

export type NamedTotal = { name: string; value: number; count: number };

export type ModelPerformance = {
  model: string;
  totalAmount: number;
  totalAh: number;
  perAhRate: number;
  recordCount: number;
  salesSharePct: number;
};

export type TypePerformance = {
  type: string;
  totalAmount: number;
  recordCount: number;
  salesSharePct: number;
};

export function limitModelPerformance(items: ModelPerformance[], limit: 10 | 20 | "all") {
  return limit === "all" ? items : items.slice(0, limit);
}

export function limitTypePerformance(items: TypePerformance[], limit: 10 | 20 | "all") {
  return limit === "all" ? items : items.slice(0, limit);
}

function rank(map: Map<string, NamedTotal>, limit?: number): NamedTotal[] {
  const list = [...map.values()].sort((a, b) => b.value - a.value);
  return limit ? list.slice(0, limit) : list;
}

function add(map: Map<string, NamedTotal>, name: string, value: number) {
  const key = name || "—";
  const cur = map.get(key) ?? { name: key, value: 0, count: 0 };
  cur.value += value;
  cur.count += 1;
  map.set(key, cur);
}

export type Delta = { pct: number | null; label: string };

export type SdAnalytics = {
  kpis: {
    revenue: number;
    documents: number;
    lines: number;
    customers: number;
    avgDoc: number;
    linesPerDoc: number;
    quantity: number;
    totalAh: number;
    positiveAhTotal: number;
    positiveAhSales: number;
    avgRealization: number;
    revenuePerAh: number;
    revenuePerCustomer: number;
    momPct: number | null;
    momLabel: string;
    topProfitCentre: string;
    topProfitCentreValue: number;
  };
  deltas: {
    revenue: Delta;
    growth: Delta;
    quantity: Delta;
    customers: Delta;
    revenuePerAh: Delta;
    revenuePerCustomer: Delta;
  };
  pareto: {
    customer: string;
    value: number;
    contributionPct: number;
    cumulativePct: number;
  }[];
  alerts: {
    id: "sales-momentum" | "customer-concentration" | "leading-main-group" | "top-profit-centre" | "revenue-per-ah";
    tone: "up" | "down" | "warn";
    title: string;
    text: string;
    basis: string;
  }[];
  revenuePerAhComparison: {
    current: { month: string; sales: number; totalAh: number; revenuePerAh: number; postingCount: number } | null;
    previous: { month: string; sales: number; totalAh: number; revenuePerAh: number; postingCount: number } | null;
    amountChange: number | null;
    percentChange: number | null;
  };
  mixByType: NamedTotal[];
  byNewRepl: NamedTotal[];
  unassignedNewReplCount: number;
  bySegment: NamedTotal[];
  topProfitCentres: NamedTotal[];
  monthly: {
    month: string;
    revenue: number;
    documents: number;
    quantity: number;
    realization: number;
  }[];
  topCustomers: NamedTotal[];
  topMaterials: NamedTotal[];
  topSalesEmployees: NamedTotal[];
  modelPerformance: ModelPerformance[];
  typePerformance: TypePerformance[];
  byMainGroup: NamedTotal[];
  subGroupsByMainGroup: Record<string, NamedTotal[]>;
  divisionsByMainGroup: Record<string, NamedTotal[]>;
  divisionsBySubGroup: Record<string, Record<string, NamedTotal[]>>;
  rows: SdLine[];
};




const MONTH_INDEX = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];

function monthSortKey(label: string): string {
  const [m, y] = label.split("-");
  const idx = MONTH_INDEX.indexOf((m ?? "").toUpperCase());
  return idx >= 0 && y ? `${y}-${String(idx + 1).padStart(2, "0")}` : label;
}

function postingMonthLabel(postingDate: string, fallbackMonth: string): string {
  const [year, month] = postingDate.slice(0, 7).split("-");
  const monthIndex = Number(month) - 1;
  return year && monthIndex >= 0 && monthIndex < MONTH_INDEX.length
    ? `${MONTH_INDEX[monthIndex]}-${year}`
    : fallbackMonth || "—";
}

export function buildSdAnalytics(rows: SdLine[]): SdAnalytics {
  const byType = new Map<string, NamedTotal>();
  const byProductType = new Map<string, NamedTotal>();
  const byNewRepl = new Map<string, NamedTotal>();
  const byPc = new Map<string, NamedTotal>();
  const byCust = new Map<string, NamedTotal>();
  const byMat = new Map<string, NamedTotal>();
  const byEmp = new Map<string, NamedTotal>();
  const bySeg = new Map<string, NamedTotal>();
  const byMain = new Map<string, NamedTotal>();
  const bySub = new Map<string, Map<string, NamedTotal>>();
  const byMainDivision = new Map<string, Map<string, NamedTotal>>();
  const bySubDivision = new Map<string, Map<string, Map<string, NamedTotal>>>();
  const byMonth = new Map<
    string,
    {
      month: string;
      revenue: number;
      quantity: number;
      ah: number;
      positiveAhSales: number;
      positiveAhTotal: number;
      positiveAhPostingCount: number;
      docs: Set<string>;
      customers: Set<string>;
    }
  >();



  const docs = new Set<string>();
  const customers = new Set<string>();
  let revenue = 0;
  let quantity = 0;
  let totalAh = 0;
  let positiveAhTotal = 0;
  let positiveAhSales = 0;
  let unassignedNewReplCount = 0;

  const qualifyingRows = qualifyingTotalAhRows(rows);
  const byModel = new Map<string, Omit<ModelPerformance, "perAhRate" | "salesSharePct">>();
  for (const row of qualifyingRows) {
    positiveAhTotal += salesNumber(row.totalAh);
    // Negative local-currency amounts remain included when Total AH is positive.
    positiveAhSales += salesNumber(row.amount);
    const model = row.model.trim();
    if (!model) continue;
    const current = byModel.get(model) ?? { model, totalAmount: 0, totalAh: 0, recordCount: 0 };
    current.totalAmount += salesNumber(row.amount);
    current.totalAh += salesNumber(row.totalAh);
    current.recordCount += 1;
    byModel.set(model, current);
  }

  const modelPerformance = [...byModel.values()]
    .map((item) => ({
      ...item,
      perAhRate: item.totalAh > 0 ? item.totalAmount / item.totalAh : 0,
      salesSharePct: positiveAhSales !== 0 ? (item.totalAmount / positiveAhSales) * 100 : 0,
    }))
    .sort((a, b) => b.totalAmount - a.totalAmount || a.model.localeCompare(b.model));

  for (const r of rows) {
    revenue += r.amount;
    quantity += r.quantity;
    totalAh += r.totalAh;
    if (r.docNo) docs.add(`${r.fiscalYear}/${r.docNo}`);
    if (r.customer) customers.add(r.customer);
    add(byType, r.salesType, r.amount);
    if (r.productType.trim()) add(byProductType, r.productType.trim(), r.amount);
    if (r.newRepl.trim()) add(byNewRepl, r.newRepl.trim(), r.amount);
    else unassignedNewReplCount += 1;
    add(byPc, profitCentreLabel(r.profitCtr, r.profitCtrName) || r.pcShortName, r.amount);
    add(byCust, r.customerName || r.customer, r.amount);
    add(byMat, r.materialDesc || r.material, r.amount);
    add(byEmp, r.salesRepName, r.amount);
    if (r.businessSegment.trim()) add(bySeg, r.businessSegment.trim(), r.amount);

    const main = r.mainGroup || "Unassigned";
    add(byMain, main, r.amount);
    let subs = bySub.get(main);
    if (!subs) {
      subs = new Map<string, NamedTotal>();
      bySub.set(main, subs);
    }
    add(subs, r.subGroup || "Unassigned", r.amount);

    const sub = r.subGroup || "Unassigned";
    const division = r.pcShortName || "Unassigned";
    let mainDivisions = byMainDivision.get(main);
    if (!mainDivisions) {
      mainDivisions = new Map<string, NamedTotal>();
      byMainDivision.set(main, mainDivisions);
    }
    add(mainDivisions, division, r.amount);

    let subGroups = bySubDivision.get(main);
    if (!subGroups) {
      subGroups = new Map<string, Map<string, NamedTotal>>();
      bySubDivision.set(main, subGroups);
    }
    let subDivisions = subGroups.get(sub);
    if (!subDivisions) {
      subDivisions = new Map<string, NamedTotal>();
      subGroups.set(sub, subDivisions);
    }
    add(subDivisions, division, r.amount);


    // Posting Date is authoritative for monthly analytics. The SAP Month field
    // can carry a different accounting label and previously placed Aug/Sep
    // postings into Jan–May buckets.
    const label = postingMonthLabel(r.postingDate, r.month);
    const bucket =
      byMonth.get(label) ?? {
        month: label,
        revenue: 0,
        quantity: 0,
        ah: 0,
        positiveAhSales: 0,
        positiveAhTotal: 0,
        positiveAhPostingCount: 0,
        docs: new Set<string>(),
        customers: new Set<string>(),
      };
    bucket.revenue += r.amount;
    bucket.quantity += r.quantity;
    bucket.ah += r.totalAh;
    if (r.totalAh > 0) {
      bucket.positiveAhSales += r.amount;
      bucket.positiveAhTotal += r.totalAh;
      bucket.positiveAhPostingCount += 1;
    }
    if (r.docNo) bucket.docs.add(r.docNo);
    if (r.customer) bucket.customers.add(r.customer);
    byMonth.set(label, bucket);
  }

  const monthBuckets = [...byMonth.values()].sort((a, b) =>
    monthSortKey(a.month).localeCompare(monthSortKey(b.month)),
  );
  const monthly = monthBuckets.map((m) => ({
    month: m.month,
    revenue: m.revenue,
    documents: m.docs.size,
    quantity: m.quantity,
    realization: m.quantity ? m.revenue / m.quantity : 0,
  }));


  const pcList = rank(byPc);
  // Compare the latest month with the most recent earlier month that carries a
  // meaningful amount, so a nearly empty month cannot blow the percentage up.
  const withRevenue = monthly.filter((m) => m.revenue !== 0);
  const last = withRevenue[withRevenue.length - 1];
  const floor = last ? Math.abs(last.revenue) * 0.05 : 0;
  const prev = last
    ? [...withRevenue.slice(0, -1)].reverse().find((m) => Math.abs(m.revenue) >= floor)
    : undefined;
  const momPct = last && prev ? ((last.revenue - prev.revenue) / Math.abs(prev.revenue)) * 100 : null;

  const revenuePerAh = totalAh ? revenue / totalAh : 0;
  const revenuePerCustomer = customers.size ? revenue / customers.size : 0;

  // Month-on-month deltas for the management tiles, using the same pair of
  // meaningful months as the headline growth number.
  const bucketOf = (label?: string) => monthBuckets.find((m) => m.month === label);
  const lastB = bucketOf(last?.month);
  const prevB = bucketOf(prev?.month);
  const cmpLabel = lastB && prevB ? `vs ${prevB.month}` : "—";
  const pctOf = (a: number, b: number): number | null =>
    lastB && prevB && b !== 0 ? ((a - b) / Math.abs(b)) * 100 : null;
  const d = (a?: number, b?: number): Delta => ({
    pct: lastB && prevB ? pctOf(a ?? 0, b ?? 0) : null,
    label: cmpLabel,
  });
  const rate = (bkt?: { positiveAhSales: number; positiveAhTotal: number }) =>
    bkt && bkt.positiveAhTotal ? bkt.positiveAhSales / bkt.positiveAhTotal : 0;
  const perCust = (bkt?: { revenue: number; customers: Set<string> }) =>
    bkt && bkt.customers.size ? bkt.revenue / bkt.customers.size : 0;

  const deltas = {
    revenue: d(lastB?.revenue, prevB?.revenue),
    growth: d(lastB?.revenue, prevB?.revenue),
    quantity: d(lastB?.quantity, prevB?.quantity),
    customers: d(lastB?.customers.size, prevB?.customers.size),
    revenuePerAh: d(rate(lastB), rate(prevB)),
    revenuePerCustomer: d(perCust(lastB), perCust(prevB)),
  };
  const perAhPoint = (bucket?: (typeof monthBuckets)[number]) => bucket && bucket.positiveAhTotal > 0
    ? {
        month: bucket.month,
        sales: bucket.positiveAhSales,
        totalAh: bucket.positiveAhTotal,
        revenuePerAh: rate(bucket),
        postingCount: bucket.positiveAhPostingCount,
      }
    : null;
  // Revenue per AH has its own eligible month pair. Sales Momentum months may
  // contain revenue but no positive Total AH, which would make this comparison empty.
  const positiveAhMonths = monthBuckets.filter((bucket) => bucket.positiveAhTotal > 0);
  const currentPerAh = perAhPoint(positiveAhMonths.at(-1));
  const previousPerAh = perAhPoint(positiveAhMonths.at(-2));
  const perAhPct = currentPerAh && previousPerAh && previousPerAh.revenuePerAh !== 0
    ? ((currentPerAh.revenuePerAh - previousPerAh.revenuePerAh) / Math.abs(previousPerAh.revenuePerAh)) * 100
    : null;
  const revenuePerAhComparison = {
    current: currentPerAh,
    previous: previousPerAh,
    amountChange: currentPerAh && previousPerAh ? currentPerAh.revenuePerAh - previousPerAh.revenuePerAh : null,
    percentChange: perAhPct,
  };

  // Customer concentration (Pareto) over the whole filtered selection. The
  // bars show only the ten largest customers, while percentages retain the
  // complete filtered customer total as their denominator.
  const custList = rank(byCust);
  const custTotal = custList.reduce((sum, c) => sum + c.value, 0);
  const cut = (n: number) => custList.slice(0, n).reduce((sum, c) => sum + c.value, 0);
  const pareto = custList.slice(0, 10).map((customer, index) => ({
    customer: customer.name,
    value: customer.value,
    contributionPct: custTotal ? (customer.value / custTotal) * 100 : 0,
    cumulativePct: custTotal ? (cut(index + 1) / custTotal) * 100 : 0,
  }));

  // Management alerts derived from the current selection.
  const mainGroupList = rank(byMain);
  const alerts: SdAnalytics["alerts"] = [];
  const pct = (v: number) => `${v >= 0 ? "+" : ""}${v.toFixed(1)}%`;
  const croreAmount = (v: number) => `₹${(v / 1e7).toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
  if (momPct != null)
    alerts.push({
      id: "sales-momentum",
      tone: momPct >= 0 ? "up" : "down",
      title: "Sales momentum",
      text: `Sales ${momPct >= 0 ? "grew" : "declined"} ${pct(momPct)} in ${last?.month} ${cmpLabel}.`,
      basis: "Latest comparable sales months",
    });
  if (custTotal)
    alerts.push({
      id: "customer-concentration",
      tone: "warn",
      title: "Customer concentration",
      text: `Top 5 customers contribute ${croreAmount(cut(5))}, equal to ${((cut(5) / custTotal) * 100).toFixed(1)}% of net sales.`,
      basis: "All customers in the current selection",
    });
  if (mainGroupList[0])
    alerts.push({
      id: "leading-main-group",
      tone: "up",
      title: "Leading main group",
      text: `${mainGroupList[0].name} leads with ${croreAmount(mainGroupList[0].value)}, equal to ${((mainGroupList[0].value / (revenue || 1)) * 100).toFixed(1)}% of sales.`,
      basis: "Sales amount grouped by main group",
    });
  if (pcList[0])
    alerts.push({
      id: "top-profit-centre",
      tone: "up",
      title: "Top profit centre",
      text: `${pcList[0].name} leads profit centres with ₹${(pcList[0].value / 1e7).toFixed(2)}.`,
      basis: "Sales amount grouped by profit centre",
    });
  if (currentPerAh)
    alerts.push({
      id: "revenue-per-ah",
      tone: perAhPct == null ? "warn" : perAhPct >= 0 ? "up" : "down",
      title: "Revenue per AH",
      text: perAhPct == null
        ? `${currentPerAh.month} has eligible Revenue per AH data; another positive-AH month is required for comparison.`
        : `Revenue per AH ${perAhPct >= 0 ? "improved" : "dropped"} ${pct(perAhPct)} in ${currentPerAh.month} vs ${previousPerAh?.month}.`,
      basis: "Latest months containing records with Total AH greater than zero",
    });

  return {
    kpis: {
      revenue,
      documents: docs.size,
      lines: rows.length,
      customers: customers.size,
      avgDoc: docs.size ? revenue / docs.size : 0,
      linesPerDoc: docs.size ? rows.length / docs.size : 0,
      quantity,
      totalAh,
      positiveAhTotal,
      positiveAhSales,
      avgRealization: quantity ? revenue / quantity : 0,
      revenuePerAh,
      revenuePerCustomer,
      momPct,
      momLabel: last && prev ? `${last.month} vs ${prev.month}` : last ? last.month : "—",
      topProfitCentre: pcList[0]?.name ?? "—",
      topProfitCentreValue: pcList[0]?.value ?? 0,
    },
    deltas,
    pareto,
    alerts,
    revenuePerAhComparison,

    mixByType: rank(byType),
    byNewRepl: rank(byNewRepl),
    unassignedNewReplCount,
    bySegment: rank(bySeg),
    topProfitCentres: pcList.slice(0, 10),
    monthly,
    topCustomers: rank(byCust, 10),
    topMaterials: rank(byMat, 10),
    topSalesEmployees: rank(byEmp, 10),
    modelPerformance,
    typePerformance: rank(byProductType).map((item) => ({
      type: item.name,
      totalAmount: item.value,
      recordCount: item.count,
      salesSharePct: revenue !== 0 ? (item.value / revenue) * 100 : 0,
    })),
    byMainGroup: rank(byMain),
    subGroupsByMainGroup: Object.fromEntries(
      [...bySub.entries()].map(([main, subs]) => [main, rank(subs)]),
    ),
    divisionsByMainGroup: Object.fromEntries(
      [...byMainDivision.entries()].map(([main, divisions]) => [main, rank(divisions)]),
    ),
    divisionsBySubGroup: Object.fromEntries(
      [...bySubDivision.entries()].map(([main, subGroups]) => [
        main,
        Object.fromEntries(
          [...subGroups.entries()].map(([sub, divisions]) => [sub, rank(divisions)]),
        ),
      ]),
    ),

    rows,
  };
}


export function uniqueValues(rows: SdLine[], pick: (r: SdLine) => string): string[] {
  return [...new Set(rows.map(pick).filter(Boolean))].sort();
}

/** Profit centre display label from PRCTR (code) and LTEXT (description). */
export function profitCentreLabel(code: string | null | undefined, name: string | null | undefined): string {
  const c = (code ?? "").trim();
  const n = (name ?? "").trim();
  if (c && n && n !== c) return `${c} — ${n}`;
  return c || n;
}

/** Unique profit centre options keyed by PRCTR code, labelled "PRCTR — LTEXT". */
export function profitCentreOptions(rows: { profitCtr: string; profitCtrName: string }[]): { value: string; label: string }[] {
  const map = new Map<string, string>();
  for (const r of rows) {
    const code = (r.profitCtr ?? "").trim();
    if (!code || map.has(code)) continue;
    map.set(code, profitCentreLabel(code, r.profitCtrName));
  }
  return [...map].map(([value, label]) => ({ value, label })).sort((a, b) => a.value.localeCompare(b.value));
}
