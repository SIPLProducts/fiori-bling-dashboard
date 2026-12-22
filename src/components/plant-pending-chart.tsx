import { groupBarLabel } from "@/lib/group-bar-label";
import { useId, useMemo } from "react";
import { Bar, BarChart, Cell, CartesianGrid, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { PlantPending } from "@/lib/open-sales-orders-plants";
import { plantChartMaximum, plantLabelLayout } from "@/lib/plant-chart-scale";

import { useOrderWording } from "@/components/order-wording";
import { OrderChartGradients, ORDER_CHART_COLORS, useChartWidth } from "@/components/order-chart-presentation";

const numeric = (value: number) => value.toLocaleString("en-IN", { maximumFractionDigits: 3 });
const measures = [
  { key: "value", label: "Pending Value (₹ Cr)", color: "var(--chart-1)", className: "text-chart-1", format: (n: number) => n.toFixed(2) },
  { key: "quantity", label: "Pending Quantity", color: "var(--chart-2)", className: "text-chart-2", format: numeric },
  { key: "count", label: "Open Orders", color: "var(--chart-4)", className: "text-chart-4", format: numeric },
] as const;

/** The bar is named by its division codes; the plant code stands in when SAP supplied no division. */
export const plantLabel = (plant: PlantPending | undefined) => plant?.divisions?.length ? plant.divisions.join(" / ") : plant?.name?.trim() || plant?.code?.trim() || "—";

/** Shortens a diagonal label to the space available; flat labels are never shortened. */
const fitLabel = (text: string, chars: number, rotated: boolean) => rotated && text.length > chars ? `${text.slice(0, Math.max(2, chars - 1))}…` : text;

export function PlantPendingChart({ plants, loading, pdf = false }: { plants: PlantPending[]; loading: boolean; pdf?: boolean }) {
  const maxima = useMemo(() => ({
    value: plantChartMaximum(plants.map((plant) => plant.value)),
    quantity: plantChartMaximum(plants.map((plant) => plant.quantity)),
    count: plantChartMaximum(plants.map((plant) => plant.count)),
  }), [plants]);
  const w = useOrderWording();
  const label = (key: string, fallback: string) => key === "value" ? w.pendingValue : key === "count" ? w.openOrders : fallback;
  const { ref: container, width } = useChartWidth();
  const gradient = useId().replace(/:/g, "");
  const slotWidth = Math.max(1, (width - 48) / Math.max(1, plants.length));
  const barWidth = Math.max(3, Math.min(22, slotWidth * 0.7));
  const labels = useMemo(() => plantLabelLayout(plants.map(plantLabel), slotWidth), [plants, slotWidth]);
  const tickTransform = labels.rotated ? `translate(${-barWidth / 2},10) rotate(-45)` : "translate(0,12)";
  return <div ref={container} className="min-w-0" aria-label="Plant-wise Pending chart">
    {plants.length ? <div className="min-w-0">
      <div className="min-w-0" data-plant-chart-row>
        <div className="flex justify-between text-[10px] font-medium">
          <span className="text-chart-1">Value (₹ Cr)</span>

        </div>
        <div className={pdf ? "h-[320px]" : "order-chart-canvas order-plant-canvas"}><ResponsiveContainer width="100%" height="100%">
          <BarChart data={plants} barCategoryGap="15%" margin={{ top: 22, right: 0, left: 0, bottom: pdf ? 44 : 0 }}>
            {OrderChartGradients({ id: gradient })}
            <CartesianGrid vertical={false} stroke="var(--chart-grid-line)" strokeDasharray="3 3" />
            <XAxis dataKey="code" interval={0} height={labels.height} padding={{ left: 0, right: 0 }} axisLine={{ stroke: "var(--chart-axis-label)" }} tickLine={false} tick={({ x, y, payload }) => {
              const plant = plants.find((item) => item.code === payload.value);
              const name = plantLabel(plant);
              return <g transform={`translate(${x},${y})`}><title>{name}</title><text textAnchor={labels.rotated ? "end" : "middle"} transform={tickTransform} className="fill-foreground text-[10px] font-semibold">{fitLabel(name, labels.chars, labels.rotated)}</text></g>;
            }} />
            <YAxis yAxisId="value" domain={[0, maxima.value]} ticks={[0, 0.25, 0.5, 0.75, 1].map((part) => part * maxima.value)} width={48} tick={{ fontSize: 10, fill: "var(--chart-1)" }} tickFormatter={numeric} tickLine={false} axisLine={{ stroke: "var(--chart-axis-label)" }} />
            <Tooltip cursor={{ fill: "var(--chart-hover-fill)" }} content={({ active, payload }) => {
              const plant = payload?.[0]?.payload as PlantPending | undefined;
              return active && plant ? <div className="max-w-80 rounded-md border border-border bg-popover p-2 text-xs text-popover-foreground shadow-tile"><p className="mb-1 font-semibold">Division: {plant.divisions?.length ? plant.divisions.join(" / ") : "—"}</p>{measures.map((metric) => <p key={metric.key} className={metric.className}>{label(metric.key, metric.label)}: {metric.format(plant[metric.key])}</p>)}</div> : null;
            }} />
            <Bar yAxisId="value" dataKey="value" name="Pending Value (₹ Cr)" fill="var(--chart-1)" barSize={barWidth} minPointSize={2} radius={[2, 2, 0, 0]} isAnimationActive={false}>
              {plants.map((plant, index) => <Cell key={plant.code} fill={`url(#${gradient}-${index % ORDER_CHART_COLORS.length})`} />)}
              <LabelList dataKey="value" position="top" angle={slotWidth < 30 ? -45 : 0} offset={6} formatter={(v: number) => groupBarLabel(v)} className="fill-chart-1 text-[10px] font-medium" />
            </Bar>
          </BarChart>
        </ResponsiveContainer></div>
      </div>
    </div> : <p className="py-6 text-center text-sm text-muted-foreground">{loading ? "Loading plants…" : "No pending orders match the selected filters."}</p>}
  </div>;
}
