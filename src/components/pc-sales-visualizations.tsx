import { useMemo } from "react";
import {
  Bar,
  CartesianGrid,
  Cell,
  ComposedChart,
  Line,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Panel } from "./report-shell";
import { buildPcSalesAnalytics, type PcSalesGroup } from "@/lib/pc-sales-analytics";
import type { SdLine } from "@/lib/sd-live";
import { radiantBar, radiantColor } from "@/lib/radiant";

const crore = (value: number) =>
  `₹${(value / 1e7).toLocaleString("en-IN", { maximumFractionDigits: 2 })} Cr`;
const fullMoney = (value: number) =>
  value.toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 });
export function PcSalesVisualizations({
  rows,
  pdf,
  onSelect,
}: {
  rows: SdLine[];
  pdf: boolean;
  onSelect: (code: string, quarter?: string) => void;
}) {
  const data = useMemo(() => buildPcSalesAnalytics(rows), [rows]);
  const colors = new Map(data.groups.map((g, i) => [g.code, radiantColor(i)]));
  const ranks = (
    groups: PcSalesGroup[],
    metric: (g: PcSalesGroup) => number = (g) => g.value,
    format = crore,
    q?: string,
  ) => {
    const max = Math.max(1, ...groups.map((g) => Math.abs(metric(g))));
    return (
      <div className="space-y-2">
        {groups.map((g) => (
          <button
            key={g.code}
            type="button"
            onClick={() => onSelect(g.code, q)}
            className="block w-full rounded-sm text-left focus-visible:outline-2 focus-visible:outline-primary"
            title={`${g.label}: ${format(metric(g))}`}
          >
            <div className="mb-1 grid grid-cols-[minmax(0,1fr)_auto] gap-2 text-xs">
              <span className="break-words font-medium text-card-foreground">{g.label}</span>
              <span className="tabular-nums text-card-foreground">{format(metric(g))}</span>
            </div>
            <div className="h-2 rounded bg-muted">
              <div
                className="h-2 rounded"
                style={{
                  width: `${(Math.abs(metric(g)) / max) * 100}%`,
                  background: radiantBar(data.groups.findIndex((p) => p.code === g.code)),
                }}
              />
            </div>
          </button>
        ))}
        {!groups.length && (
          <p className="text-sm text-muted-foreground">
            No profit-center data for the selected filters
          </p>
        )}
      </div>
    );
  };
  const series = data.top10;
  const trend = data.monthly.map((m) => ({
    period: m.period,
    ...Object.fromEntries(series.map((g, i) => [`pc${i}`, m.values[g.code] ?? 0])),
  }));
  const comparison = data.quarters.map((q) => ({
    period: q.key.replace("Q", "QTR "),
    ...Object.fromEntries(
      series.map((g, i) => [`pc${i}`, q.groups.find((p) => p.code === g.code)?.value ?? 0]),
    ),
  }));
  const legend = (
    <div className="mt-3 flex flex-wrap gap-x-3 gap-y-2 text-[11px]">
      {series.map((g) => (
        <button
          key={g.code}
          type="button"
          onClick={() => onSelect(g.code)}
          className="flex items-start gap-1 text-left text-card-foreground"
        >
          <span
            className="mt-1 size-2 shrink-0 rounded-full"
            style={{ background: colors.get(g.code) }}
          />
          <span className="break-words">{g.label}</span>
        </button>
      ))}
    </div>
  );
  const seriesChart = (points: typeof trend, bars: boolean) => (
    <>
      <div className="h-72 min-w-0">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={points} margin={{ top: 12, right: 12, bottom: 8, left: 8 }}>
            <CartesianGrid stroke="var(--chart-grid-line)" strokeDasharray="2 6" vertical={false} />
            <XAxis dataKey="period" tick={{ fontSize: 11, fill: "var(--chart-axis-label)" }} />
            <YAxis
              width={65}
              tickFormatter={(v: number) => (v / 1e7).toFixed(1)}
              tick={{ fontSize: 11, fill: "var(--chart-axis-label)" }}
              label={{ value: "₹ Cr", position: "insideTopLeft", fill: "var(--chart-axis-label)" }}
            />
            <Tooltip
              formatter={(value: number) => fullMoney(value)}
              contentStyle={{
                background: "var(--popover)",
                color: "var(--popover-foreground)",
                borderColor: "var(--border)",
                maxWidth: 420,
              }}
            />
            {series.map((g, i) =>
              bars ? (
                <Bar
                  key={g.code}
                  dataKey={`pc${i}`}
                  name={g.label}
                  fill={colors.get(g.code)}
                  radius={[3, 3, 0, 0]}
                  isAnimationActive={false}
                  onClick={() => onSelect(g.code)}
                />
              ) : (
                <Line
                  key={g.code}
                  dataKey={`pc${i}`}
                  name={g.label}
                  stroke={colors.get(g.code)}
                  strokeWidth={2}
                  dot={{ r: 2 }}
                  isAnimationActive={false}
                />
              ),
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      {legend}
    </>
  );
  const rowClass = pdf ? "grid grid-cols-2 gap-4" : "grid grid-cols-1 gap-4 lg:grid-cols-2";
  return (
    <>
      <div data-pdf-page-block className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {[
          ["Net Sales", crore(data.total)],
          ["Profit Centers", String(data.groups.length)],
          [
            "Total LAH",
            `${(data.totalAh / 1e5).toLocaleString("en-IN", { maximumFractionDigits: 2 })} LAH`,
          ],
          ["AH Sales", crore(data.ahSales)],
        ].map(([title, value]) => (
          <Panel key={title} title={title ?? ""}>
            <p className="text-2xl font-semibold tabular-nums text-card-foreground">{value}</p>
          </Panel>
        ))}
      </div>
      <div data-pdf-page-block className={rowClass}>
        <Panel title="Top 10 Profit Centers">{ranks(data.top10)}</Panel>
        <Panel title="Profit Center Sales Composition">
          <div className="grid min-w-0 grid-cols-[minmax(0,1fr)_minmax(0,1fr)] items-start gap-3">
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={data.groups.filter((g) => g.value > 0)}
                    dataKey="value"
                    nameKey="label"
                    innerRadius="55%"
                    outerRadius="85%"
                    isAnimationActive={false}
                    onClick={(g: PcSalesGroup) => onSelect(g.code)}
                  >
                    {data.groups
                      .filter((g) => g.value > 0)
                      .map((g) => (
                        <Cell key={g.code} fill={colors.get(g.code)} />
                      ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => fullMoney(v)} />
                </PieChart>
              </ResponsiveContainer>
            </div>
            <div className={pdf ? "space-y-2" : "max-h-72 space-y-2 overflow-y-auto"}>
              {data.groups.map((g) => (
                <button
                  key={g.code}
                  type="button"
                  onClick={() => onSelect(g.code)}
                  className="block w-full text-left text-xs"
                >
                  <span className="break-words text-card-foreground">{g.label}</span>
                  <span className="block font-semibold text-card-foreground">{crore(g.value)}</span>
                </button>
              ))}
            </div>
          </div>
          {data.groups.some((g) => g.value <= 0) && (
            <p className="mt-2 text-xs text-muted-foreground">
              Donut shows positive sales; the list and total retain zero and negative balances.
            </p>
          )}
        </Panel>
      </div>
      <div data-pdf-page-block>
        <Panel title="Profit Center Sales Overview">
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
            {data.groups.map((g) => (
              <button
                key={g.code}
                type="button"
                onClick={() => onSelect(g.code)}
                className="min-w-0 rounded-md border border-border p-3 text-left text-card-foreground"
                style={{
                  background: `color-mix(in oklab, ${colors.get(g.code)} 18%, var(--card))`,
                }}
              >
                <span className="block break-words text-xs font-semibold">{g.label}</span>
                <span className="mt-2 block font-semibold tabular-nums">{crore(g.value)}</span>
                <span className="block text-xs">
                  {g.count.toLocaleString("en-IN")} posting lines
                </span>
              </button>
            ))}
          </div>
        </Panel>
      </div>
      {data.quarters.length > 0 && (
        <div
          data-pdf-page-block
          className={pdf ? rowClass : "grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4"}
        >
          {data.quarters.map((q) => (
            <Panel key={q.key} title={`Top 10 Profit Centers — ${q.key.replace("Q", "QTR ")}`}>
              <p className="mb-3 text-sm font-semibold text-card-foreground">
                Quarter Net Sales: {crore(q.total)}
              </p>
              {ranks(q.groups.slice(0, 10), undefined, undefined, q.key)}
            </Panel>
          ))}
        </div>
      )}
      <div data-pdf-page-block className={rowClass}>
        <Panel title="Profit Center Sales Trend — Top 10">{seriesChart(trend, false)}</Panel>
        <Panel title="Quarterly Profit Center Comparison — Top 10">
          {seriesChart(comparison, true)}
        </Panel>
      </div>
      <div data-pdf-page-block className={rowClass}>
        <Panel title="Profit Center Contribution — Top 10">
          {ranks(
            data.top10,
            (g) => g.value,
            (v) => `${crore(v)} · ${data.total ? ((v / data.total) * 100).toFixed(1) : "0"}%`,
          )}
          <p className="mt-3 text-xs text-muted-foreground">
            Contribution is calculated against all filtered profit-center net sales.
          </p>
        </Panel>
        <Panel title="Profit Center AH Sales — Top 10">
          {ranks(
            [...data.groups]
              .filter((g) => g.totalAh > 0)
              .sort((a, b) => b.ahSales - a.ahSales)
              .slice(0, 10),
            (g) => g.ahSales,
          )}
        </Panel>
      </div>
      <div data-pdf-page-block className={rowClass}>
        <Panel title="Profit Center Quantity — Top 10">
          {ranks(
            [...data.groups].sort((a, b) => b.quantity - a.quantity).slice(0, 10),
            (g) => g.quantity,
            (v) => v.toLocaleString("en-IN", { maximumFractionDigits: 2 }),
          )}
        </Panel>
        <Panel title="Profit Center Highlights">
          <div className="space-y-3 text-sm text-card-foreground">
            <p>
              Highest Net Sales: <strong>{data.top10[0]?.label ?? "No data"}</strong>
            </p>
            <p>{data.top10[0] ? crore(data.top10[0].value) : "—"}</p>
            <p>
              {data.groups.length} profit centers · {rows.length.toLocaleString("en-IN")} posting
              lines
            </p>
            <p className="text-xs text-muted-foreground">
              Rankings show Top 10 only. Summary totals and detailed data include every filtered
              profit center.
            </p>
          </div>
        </Panel>
      </div>
    </>
  );
}
