import { createFileRoute } from "@tanstack/react-router";
import { AccessDenied, ReportShell } from "@/components/report-shell";
import { ModuleComingSoon } from "@/components/module-coming-soon";
import { hasScreen } from "@/lib/screens";
import { useLaunchpad } from "@/lib/use-launchpad";

export const Route = createFileRoute("/_authenticated/reports/pp/consumption-report")({
  head: () => ({ meta: [
    { title: "Consumption Report — HBL MIS Portal" },
    { name: "description", content: "Production Planning: Consumption Report." },
    { property: "og:title", content: "Consumption Report — HBL MIS Portal" },
    { property: "og:description", content: "Production Planning: Consumption Report." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Page,
});

function Page() {
  const { data, isLoading } = useLaunchpad();
  const allowed = data?.isSuperAdmin || hasScreen(data?.screens, "pp.consumption-report");
  return <ReportShell title="Consumption Report" description="Production Planning">
    {!isLoading && !allowed ? <AccessDenied area="Consumption Report" /> : <ModuleComingSoon title="Consumption Report" />}
  </ReportShell>;
}
