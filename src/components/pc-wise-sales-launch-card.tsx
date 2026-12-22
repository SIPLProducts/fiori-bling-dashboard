import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { ArrowRight } from "lucide-react";
import { fetchSdLines, applySdFilters, currentSdFilters, localIsoDate, buildSdAnalytics } from "@/lib/sd-live";
import { materialProfitCenterRows } from "@/lib/material-profit-center";
import { STABLE_SALES_QUERY_OPTIONS } from "@/lib/stable-sales-query";
import { scopeRowsToAssigned } from "@/lib/user-access";
import { useUserAccess } from "@/lib/use-user-access";
import { emptySharedSalesFilters, readSharedSalesFilters, subscribeSharedSalesFilters } from "@/lib/shared-sales-filters";

export function PcWiseSalesLaunchCard() {
  const { data, error, isLoading } = useQuery({ queryKey: ["sd-live-lines", "v5-material-pc"], queryFn: fetchSdLines, ...STABLE_SALES_QUERY_OPTIONS });
  const access = useUserAccess();
  const [shared, setShared] = useState(emptySharedSalesFilters);
  useEffect(() => { setShared(readSharedSalesFilters()); return subscribeSharedSalesFilters(setShared); }, []);
  const analytics = useMemo(() => {
    const scoped = scopeRowsToAssigned(data ?? [], access, { profitCentre: (row) => row.profitCtr });
    const filters = { ...currentSdFilters(), ...shared, profitCentres: [], to: shared.to || localIsoDate(), ...(shared.from || shared.to ? { fiscalYears: [], quarters: [] } : {}) };
    return buildSdAnalytics(applySdFilters(materialProfitCenterRows(scoped), filters));
  }, [data, access, shared]);
  return <section className="flex h-full min-h-[188px] flex-col rounded-2xl border border-primary/25 bg-launchpad-tile p-4 shadow-launchpad-tile" style={{ background: "linear-gradient(160deg, color-mix(in oklab, var(--kpi-4) var(--kpi-tint), var(--color-launchpad-tile)), var(--color-launchpad-tile) 70%)" }}>
    <p className="text-[11px] font-semibold uppercase text-primary">Profit Center Wise Sales</p>
    <p className="mt-1 text-2xl font-semibold tabular text-foreground">{isLoading ? "Loading…" : error ? "Data unavailable" : `₹${(analytics.kpis.revenue / 1e7).toLocaleString("en-IN", { maximumFractionDigits: 2 })} Cr`}</p>
    <p className="mt-1 text-[10px] text-muted-foreground">Net Sales · Material Profit Center</p>
    {analytics.topProfitCentres.slice(0, 3).map((pc) => <div key={pc.name} className="mt-1 flex gap-2 text-[10px]"><span className="min-w-0 flex-1 truncate" title={pc.name}>{pc.name}</span><span className="shrink-0 tabular">₹{(pc.value / 1e7).toFixed(2)} Cr</span></div>)}
    <div className="mt-auto flex justify-end pt-3"><Link to="/reports/sd/pc-wise-sales" aria-label="Open: Profit Center Wise Sales" className="inline-flex items-center gap-1 rounded-full btn-action px-3 py-1 text-[10px]">Open<ArrowRight className="size-3.5" /></Link></div>
  </section>;
}
