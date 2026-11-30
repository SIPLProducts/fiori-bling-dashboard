import { createFileRoute } from "@tanstack/react-router";
import { AccessDenied, ReportShell } from "@/components/report-shell";
import { ModuleComingSoon } from "@/components/module-coming-soon";
import { hasScreen } from "@/lib/screens";
import { useLaunchpad } from "@/lib/use-launchpad";

export const Route = createFileRoute("/_authenticated/reports/pp/standard-vs-actual")({
  head: () => ({ meta: [
    { title: "Standard vs. Actual — HBL MIS Portal" },
    { name: "description", content: "Production Planning: Standard vs. Actual." },
    { property: "og:title", content: "Standard vs. Actual — HBL MIS Portal" },
    { property: "og:description", content: "Production Planning: Standard vs. Actual." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Page,
});

function Page() {
  const { data, isLoading } = useLaunchpad();
  const allowed = data?.isSuperAdmin || hasScreen(data?.screens, "pp.standard-vs-actual");
  return <ReportShell title="Standard vs. Actual" description="Production Planning">
    {!isLoading && !allowed ? <AccessDenied area="Standard vs. Actual" /> : <ModuleComingSoon title="Standard vs. Actual" />}
  </ReportShell>;
}
