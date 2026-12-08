import { createFileRoute } from "@tanstack/react-router";

import { StaticHtmlPage, getPageHead } from "@/components/StaticHtmlPage";

export const Route = createFileRoute("/dashboard/analytics")({
  head: () => getPageHead("dashboardAnalytics"),
  component: Page,
});

function Page() {
  return <StaticHtmlPage page="dashboardAnalytics" />;
}
