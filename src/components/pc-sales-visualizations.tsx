import { useMemo } from "react";
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  Cell,
  ResponsiveContainer,
  Tooltip as ChartTooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Panel } from "./report-shell";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "./ui/tooltip";
import {
  pcCategorySales,
  pcQuarterCategories,
  visiblePcCategories,
  type PcCategory,
  type PcCategoryKey,
} from "@/lib/pc-category-sales";
import type { SdLine } from "@/lib/sd-live";
import { radiantColor } from "@/lib/radiant";
export type PcCategorySelection = {
  category: PcCategoryKey;
  value: string;
  profitCentre: string;
  quarter?: string;
  fiscalYear?: string;
};
const money = (v: number) =>
  v.toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
const cr = (v: number) => `₹${(v / 1e7).toLocaleString("en-IN", { maximumFractionDigits: 2 })} Cr`;
export function PcSalesVisualizations({
  rows,
  pdf,
  onSelect,
}: {
  rows: SdLine[];
  pdf: boolean;
  onSelect: (s: PcCategorySelection) => void;
}) {
  const pcs = useMemo(() => visiblePcCategories(pcCategorySales(rows, "profitCtr")), [rows]);
  const colors = new Map(pcs.map((p, i) => [p.key, radiantColor(i)]));
  const quarters = useMemo(() => pcQuarterCategories(rows), [rows]);
  const groups = (key: PcCategoryKey) => visiblePcCategories(pcCategorySales(rows, key));
  const breakdown = (
    items: PcCategory[],
    category: PcCategoryKey,
    label: string,
    quarter?: string,
    fiscalYear?: string,
  ) => {
    const max = Math.max(1, ...items.map((g) => g.pcs.reduce((s, p) => s + Math.abs(p.value), 0)));
    return (
      <TooltipProvider delayDuration={100}>
        <div className="space-y-4">
          {items.map((g) => (
            <div key={g.key}>
              <div className="mb-1 grid grid-cols-[minmax(0,1fr)_auto] gap-2 text-xs text-card-foreground">
                <span className="break-words font-semibold">
                  {g.name}
                  {g.key && g.name !== g.key ? ` · ${g.key}` : ""}
                </span>
                <strong className="tabular-nums">{cr(g.total)}</strong>
              </div>
              <div
                className="flex h-3 overflow-hidden rounded bg-muted"
                style={{
                  width: `${Math.max(2, (g.pcs.reduce((s, p) => s + Math.abs(p.value), 0) / max) * 100)}%`,
                }}
              >
                {g.pcs.map((p) => (
                  <Tooltip key={p.code}>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        aria-label={`Bar ${label}: ${g.name}; Profit Center: ${p.name}; ${cr(p.value)}`}
                        onClick={() =>
                          onSelect({
                            category,
                            value: g.key,
                            profitCentre: p.code,
                            ...(quarter ? { quarter } : {}),
                            ...(fiscalYear ? { fiscalYear } : {}),
                          })
                        }
                        style={{
                          width: `${
                            (Math.abs(p.value) /
                              Math.max(
                                1,
                                g.pcs.reduce((s, p) => s + Math.abs(p.value), 0),
                              )) *
                            100
                          }%`,
                          background: colors.get(p.code),
                        }}
                      />
                    </TooltipTrigger>
                    <TooltipContent className="max-w-80 whitespace-normal bg-popover text-popover-foreground border border-border">
                      <p>
                        {label}: {g.name}
                      </p>
                      <p>Profit Center Name: {p.name}</p>
                      <p>Profit Center Code: {p.code || "—"}</p>
                      <p>Value: {money(p.value)}</p>
                    </TooltipContent>
                  </Tooltip>
                ))}
              </div>
              <div className="mt-1 space-y-1">
                {g.pcs.map((p) => (
                  <Tooltip key={p.code}>
                    <TooltipTrigger asChild>
                      <button
                        type="button"
                        onClick={() =>
                          onSelect({
                            category,
                            value: g.key,
                            profitCentre: p.code,
                            ...(quarter ? { quarter } : {}),
                            ...(fiscalYear ? { fiscalYear } : {}),
                          })
                        }
                        aria-label={`${label}: ${g.name}; Profit Center: ${p.name}; ${cr(p.value)}`}
                        className="grid w-full grid-cols-[minmax(0,1fr)_auto] gap-2 rounded-sm text-left text-[11px] text-card-foreground focus-visible:outline-2 focus-visible:outline-primary"
                      >
                        <span className="flex min-w-0 items-start gap-1">
                          <span
                            className="mt-1 size-2 shrink-0 rounded-full"
                            style={{ background: colors.get(p.code) }}
                          />
                          <span className="break-words">
                            {p.name} · {p.code || "—"}
                          </span>
                        </span>
                        <span className="tabular-nums">{cr(p.value)}</span>
                      </button>
                    </TooltipTrigger>
                    <TooltipContent className="max-w-80 whitespace-normal bg-popover text-popover-foreground border border-border">
                      <p>
                        {label}: {g.name}
                      </p>
                      {g.key && (
                        <p>
                          {label} Code: {g.key}
                        </p>
                      )}
                      <p>Profit Center Name: {p.name}</p>
                      <p>Profit Center Code: {p.code || "—"}</p>
                      <p>Value: {money(p.value)}</p>
                    </TooltipContent>
                  </Tooltip>
                ))}
              </div>
            </div>
          ))}
          {items.some((g) => g.pcs.some((p) => p.value < 0)) && (
            <p className="text-xs text-muted-foreground">
              Bar widths show contribution magnitudes; signed values and totals retain negative
              adjustments.
            </p>
          )}
          {!items.length && (
            <p className="py-6 text-center text-xs text-muted-foreground">
              No named entries for selected filters
            </p>
          )}
        </div>
      </TooltipProvider>
    );
  };
  const card = (title: string, key: PcCategoryKey, label: string, limit = 10) => (
    <Panel key={title} title={title}>
      {breakdown(groups(key).slice(0, limit), key, label)}
    </Panel>
  );
  const series = pcs.slice(0, 10);
  const months = groups("postingDate").sort((a, b) => a.key.localeCompare(b.key));
  const trend = months.map((m) => ({
    period: m.key,
    ...Object.fromEntries(
      series.map((p, i) => [`pc${i}`, m.pcs.find((v) => v.code === p.key)?.value ?? 0]),
    ),
  }));
  const quarterSeries = quarters.map((q) => ({
    period: q.label,
    ...Object.fromEntries(
      series.map((p, i) => [
        `pc${i}`,
        q.rows.filter((r) => r.profitCtr === p.key).reduce((s, r) => s + r.amount, 0),
      ]),
    ),
  }));
  const chart = (points: typeof trend, bars: boolean) => !series.length ? (
    <p className="py-6 text-center text-xs text-muted-foreground">No named entries for selected filters</p>
  ) : (
    <>
      <div className="h-72 min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={points}>
            <CartesianGrid stroke="var(--chart-grid-line)" strokeDasharray="2 6" />
            <XAxis dataKey="period" tick={{ fontSize: 10, fill: "var(--chart-axis-label)" }} />
            <YAxis
              width={60}
              tickFormatter={(v: number) => (v / 1e7).toFixed(1)}
              tick={{ fontSize: 10, fill: "var(--chart-axis-label)" }}
            />
            <ChartTooltip
              content={({ active, payload, label }) =>
                active && payload?.length ? (
                  <div className="max-w-96 rounded border border-border bg-popover p-3 text-xs text-popover-foreground">
                    <p className="mb-2 font-semibold">Period: {label}</p>
                    {payload.map((item) => {
                      const index = Number(String(item.dataKey).replace("pc", ""));
                      const pc = series[index];
                      return pc ? (
                        <div key={pc.key} className="mb-2">
                          <p>Profit Center Name: {pc.name}</p>
                          <p>Profit Center Code: {pc.key}</p>
                          <p>Value: {money(Number(item.value) || 0)}</p>
                        </div>
                      ) : null;
                    })}
                  </div>
                ) : null
              }
            />
            {series.map((p, i) =>
              bars ? (
                <Bar
                  key={p.key}
                  dataKey={`pc${i}`}
                  name={`${p.name} · ${p.key}`}
                  fill={colors.get(p.key)}
                  isAnimationActive={false}
                />
              ) : (
                <Line
                  key={p.key}
                  dataKey={`pc${i}`}
                  name={`${p.name} · ${p.key}`}
                  stroke={colors.get(p.key)}
                  strokeWidth={2}
                  isAnimationActive={false}
                />
              ),
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-card-foreground">
        {series.map((p) => (
          <span key={p.key} className="flex items-start gap-1">
            <span
              className="mt-1 size-2 shrink-0 rounded-full"
              style={{ background: colors.get(p.key) }}
            />
            {p.name} · {p.key}
          </span>
        ))}
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Amount in ₹ Cr · Top 10 profit-center series; totals include every profit center.
      </p>
    </>
  );
  const row = pdf ? "grid grid-cols-2 gap-4" : "grid grid-cols-1 gap-4 lg:grid-cols-2";
  return (
    <>
      <div data-pdf-page-block className={row}>
        {card("Sales by Main Group", "mainGroup", "Main Group", Number.MAX_SAFE_INTEGER)}
        {card("Main Group", "mainGroup", "Main Group", Number.MAX_SAFE_INTEGER)}
      </div>
      <div data-pdf-page-block className={pdf ? row : "grid grid-cols-1 gap-4 md:grid-cols-3"}>
        {card("Sales by Business", "subGroup", "Business", Number.MAX_SAFE_INTEGER)}
        {card("Sales by Product Group", "subGroup2", "Product Group", Number.MAX_SAFE_INTEGER)}
        {card("Sales by Location", "subGroup3", "Location", Number.MAX_SAFE_INTEGER)}
      </div>
      <div
        data-pdf-page-block
        className={
          pdf
            ? row
            : `grid grid-cols-1 gap-4 md:grid-cols-2 ${quarters.length >= 4 ? "xl:grid-cols-5" : "xl:grid-cols-4"}`
        }
      >
        {card("Top 10 Customers", "customer", "Customer Name")}
        {quarters.map((q) => (
          <Panel key={q.key} title={q.label}>
            {breakdown(visiblePcCategories(pcCategorySales(q.rows, "customer")).slice(0, 10), "customer", "Customer Name", q.quarter, q.fy)}
          </Panel>
        ))}
      </div>
      <div data-pdf-page-block className={row}>
        <Panel title="Segment">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={groups("segment").flatMap((g) =>
                      g.pcs
                        .filter((p) => p.value > 0)
                        .map((p) => ({
                          category: g.key,
                          categoryName: g.name,
                          code: p.code,
                          name: p.name,
                          value: p.value,
                        })),
                    )}
                    dataKey="value"
                    nameKey="categoryName"
                    innerRadius="55%"
                    outerRadius="85%"
                    isAnimationActive={false}
                    onClick={(point: { category: string; code: string }) =>
                      onSelect({
                        category: "segment",
                        value: point.category,
                        profitCentre: point.code,
                      })
                    }
                  >
                    {groups("segment").flatMap((g) =>
                      g.pcs
                        .filter((p) => p.value > 0)
                        .map((p) => <Cell key={`${g.key}-${p.code}`} fill={colors.get(p.code)} />),
                    )}
                  </Pie>
                  <ChartTooltip
                    content={({ active, payload }) => {
                      const p = payload?.[0]?.payload as
                        | { categoryName: string; name: string; code: string; value: number }
                        | undefined;
                      return active && p ? (
                        <div className="rounded border border-border bg-popover p-3 text-xs text-popover-foreground">
                          <p>Segment: {p.categoryName}</p>
                          <p>Profit Center Name: {p.name}</p>
                          <p>Profit Center Code: {p.code}</p>
                          <p>Value: {money(p.value)}</p>
                        </div>
                      ) : null;
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
            {breakdown(groups("segment"), "segment", "Segment")}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Donut shows positive contributions; the breakdown retains negative and zero values.
          </p>
        </Panel>
        {card("Customer Contribution (Top Sales up to 10)", "customer", "Customer Name")}
        <Panel title="Sales Trend">{chart(trend, false)}</Panel>
        <Panel title="Quarterly Profit Center Comparison">{chart(quarterSeries, true)}</Panel>
      </div>
      <div data-pdf-page-block className={row}>
        {card("Sales by New_Repl", "newRepl", "New/Repl")}
        <Panel title="Management Alerts">
          <p className="text-sm text-card-foreground">
            Leading customer: {groups("customer")[0]?.name || "—"}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            Profit-center contributions follow the selected filters.
          </p>
          {breakdown(groups("customer").slice(0, 1), "customer", "Customer Name")}
        </Panel>
      </div>
      <div
        data-pdf-page-block
        className={pdf ? row : "grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4"}
      >
        {card("Top 10 Materials", "material", "Material")}
        {card("Top 10 Sales Men", "salesRepName", "Sales Employee")}
        {card("Top 10 Industry Name", "industryName", "Industry")}
        {card("Top 10 Material Profit Centers", "profitCtr", "Profit Center Name")}
      </div>
      <div data-pdf-page-block className={row}>
        {card("Sales by Model", "model", "Model")}
        {card("Model Wise Type", "productType", "Type")}
      </div>
    </>
  );
}
