import { createFileRoute } from "@tanstack/react-router";

import { StaticHtmlPage, getPageHead } from "@/components/StaticHtmlPage";

export const Route = createFileRoute("/dashboard/")({
  head: () => getPageHead("dashboard"),
  component: Page,
});

function Page() {
  return <StaticHtmlPage page="dashboard" />;
}
