import { createFileRoute } from "@tanstack/react-router";

import { StaticHtmlPage, getPageHead } from "@/components/StaticHtmlPage";

export const Route = createFileRoute("/account/logs")({
  head: () => getPageHead("accountLogs"),
  component: Page,
});

function Page() {
  return <StaticHtmlPage page="accountLogs" />;
}
