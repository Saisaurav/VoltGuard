import { createFileRoute } from "@tanstack/react-router";

import { StaticHtmlPage, getPageHead } from "@/components/StaticHtmlPage";

export const Route = createFileRoute("/dashboard/team")({
  head: () => getPageHead("dashboardTeam"),
  component: Page,
});

function Page() {
  return <StaticHtmlPage page="dashboardTeam" />;
}
