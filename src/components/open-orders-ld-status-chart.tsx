import { groupBarLabel } from "@/lib/group-bar-label";
import { useId } from 'react';
import { useOrderWording } from './order-wording';
import { Bar, BarChart, CartesianGrid, Cell, LabelList, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { ldStatusColorRole, type summarizeLdStatus } from '@/lib/open-orders-ld-status';

export function OpenOrdersLdStatusChart({ data, pdf = false }: { data: ReturnType<typeof summarizeLdStatus>; pdf?: boolean }) {
  const w = useOrderWording();
  const gradient = useId().replace(/:/g, '');
  const formatValue = (value: number) => `₹${value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} Cr`;
  return <div className="order-ld-canvas" role="img" aria-label={data.map(row => `${row.status}: ${row.count} order lines, ${formatValue(row.value)}`).join('; ')}>
    <ResponsiveContainer width="100%" height={pdf ? 250 : '100%'}>
      <BarChart data={data} margin={{ top: 30, right: 12, left: 0, bottom: 8 }}>
        <defs>{(['Y', 'N'] as const).map(status => { const color = `var(--${ldStatusColorRole(status)})`; return <linearGradient key={status} id={`${gradient}-${status}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={`color-mix(in oklab, ${color} var(--order-gradient-light-share), var(--quick-view-value))`} />
          <stop offset="45%" stopColor={color} />
          <stop offset="100%" stopColor={`color-mix(in oklab, ${color} var(--order-gradient-deep-share), var(--foreground))`} />
        </linearGradient>; })}</defs>
        <CartesianGrid vertical={false} stroke="var(--chart-grid-line)" />
        <XAxis dataKey="status" tick={{ fill: 'var(--card-foreground)', fontSize: 12 }} />
        <YAxis width={55} domain={[0, (maximum: number) => maximum > 0 ? Math.ceil(maximum * 1.15) : 1]} tickFormatter={(value: number) => value.toLocaleString('en-IN', { maximumFractionDigits: 1 })} tick={{ fill: 'var(--card-foreground)', fontSize: 10 }} label={{ value: 'Value (₹ Cr)', angle: -90, position: 'insideLeft', fill: 'var(--card-foreground)', fontSize: 10 }} />
        <Tooltip content={({ active, payload }) => {
          const row = payload?.[0]?.payload as typeof data[number] | undefined;
          return active && row ? <div className="rounded-md border border-border bg-popover p-2 text-xs text-popover-foreground shadow-tile"><strong>LD Status: {row.status}</strong><p>{w.book ? `${w.count}: ${row.count.toLocaleString('en-IN')}` : `${row.count.toLocaleString('en-IN')} order lines`}</p><p>{w.book ? `${w.value}: ` : ''}{formatValue(row.value)}</p></div> : null;
        }} />
        <Bar dataKey="value" name={w.value} maxBarSize={48} radius={[4, 4, 0, 0]} isAnimationActive={false}>
          {data.map(row => <Cell key={row.status} fill={`url(#${gradient}-${row.status})`} />)}
          <LabelList dataKey="value" position="top" formatter={(v: number) => groupBarLabel(v)} className="fill-foreground text-[11px]" />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  </div>;
}
