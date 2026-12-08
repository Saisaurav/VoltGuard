import { createFileRoute } from "@tanstack/react-router";

import { StaticHtmlPage, getPageHead } from "@/components/StaticHtmlPage";

export const Route = createFileRoute("/dashboard/devices/")({
  head: () => getPageHead("dashboardDevices"),
  component: Page,
});

function Page() {
  return <StaticHtmlPage page="dashboardDevices" />;
}
