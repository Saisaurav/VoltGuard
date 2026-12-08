import { createFileRoute } from "@tanstack/react-router";

import { StaticHtmlPage, getPageHead } from "@/components/StaticHtmlPage";

export const Route = createFileRoute("/dashboard/devices/$id")({
  head: () => getPageHead("dashboardDevice"),
  component: Page,
});

function Page() {
  return <StaticHtmlPage page="dashboardDevice" />;
}
