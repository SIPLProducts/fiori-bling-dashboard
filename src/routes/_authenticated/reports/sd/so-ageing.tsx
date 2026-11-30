import { createFileRoute } from "@tanstack/react-router";
import { AccessDenied, ReportShell } from "@/components/report-shell";
import { ModuleComingSoon } from "@/components/module-coming-soon";
import { hasScreen } from "@/lib/screens";
import { useLaunchpad } from "@/lib/use-launchpad";

export const Route = createFileRoute("/_authenticated/reports/sd/so-ageing")({
  head: () => ({ meta: [
    { title: "SO Ageing — HBL MIS Portal" },
    { name: "description", content: "Sales & Distribution: SO Ageing." },
    { property: "og:title", content: "SO Ageing — HBL MIS Portal" },
    { property: "og:description", content: "Sales & Distribution: SO Ageing." },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary_large_image" },
  ] }),
  component: Page,
});

function Page() {
  const { data, isLoading } = useLaunchpad();
  const allowed = data?.isSuperAdmin || hasScreen(data?.screens, "sd.so-ageing");
  return <ReportShell title="SO Ageing" description="Sales & Distribution">
    {!isLoading && !allowed ? <AccessDenied area="SO Ageing" /> : <ModuleComingSoon title="SO Ageing" />}
  </ReportShell>;
}
