import { createFileRoute } from "@tanstack/react-router";

import { StaticHtmlPage, getPageHead } from "@/components/StaticHtmlPage";

export const Route = createFileRoute("/dashboard/settings")({
  head: () => getPageHead("dashboardSettings"),
  component: Page,
});

function Page() {
  return <StaticHtmlPage page="dashboardSettings" />;
}
