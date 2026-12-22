import { createFileRoute } from "@tanstack/react-router";
import { SdLiveDashboard } from "@/components/sd-live-dashboard";
import { AccessDenied, ReportShell } from "@/components/report-shell";
import { GlassLoadingPage } from "@/components/glass-loading-page";
import { hasScreen } from "@/lib/screens";
import { useLaunchpad } from "@/lib/use-launchpad";

export const Route = createFileRoute("/_authenticated/reports/sd/pc-wise-sales")({
  head: () => ({ meta: [
    { title: "Profit Center Wise Sales — HBL MIS Portal" },
    { name: "description", content: "Net Sales by material profit center with Top 10 rankings and detailed posting lines." },
    { property: "og:title", content: "Profit Center Wise Sales — HBL MIS Portal" },
    { property: "og:description", content: "Net Sales by material profit center with Top 10 rankings and detailed posting lines." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: ProfitCenterWiseSalesPage,
});
function ProfitCenterWiseSalesPage() {
  const { data, isLoading } = useLaunchpad();
  const allowed = data?.isSuperAdmin || hasScreen(data?.screens, "sd.pc-wise-sales");
  return <ReportShell title="" description="Net Sales by material profit center">
    {isLoading ? <GlassLoadingPage /> : allowed ? <SdLiveDashboard materialPc /> : <AccessDenied area="Profit Center Wise Sales" />}
  </ReportShell>;
}
