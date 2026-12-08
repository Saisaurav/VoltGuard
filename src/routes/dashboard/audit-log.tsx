import { createFileRoute } from "@tanstack/react-router";

import { StaticHtmlPage, getPageHead } from "@/components/StaticHtmlPage";

export const Route = createFileRoute("/dashboard/audit-log")({
  head: () => getPageHead("dashboardAudit"),
  component: Page,
});

function Page() {
  return <StaticHtmlPage page="dashboardAudit" />;
}
