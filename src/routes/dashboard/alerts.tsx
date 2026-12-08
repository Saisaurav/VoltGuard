import { createFileRoute } from "@tanstack/react-router";

import { StaticHtmlPage, getPageHead } from "@/components/StaticHtmlPage";

export const Route = createFileRoute("/dashboard/alerts")({
  head: () => getPageHead("dashboardAlerts"),
  component: Page,
});

function Page() {
  return <StaticHtmlPage page="dashboardAlerts" />;
}
