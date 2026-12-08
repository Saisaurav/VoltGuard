import { createFileRoute } from "@tanstack/react-router";

import { StaticHtmlPage, getPageHead } from "@/components/StaticHtmlPage";

export const Route = createFileRoute("/account/support")({
  head: () => getPageHead("accountSupport"),
  component: Page,
});

function Page() {
  return <StaticHtmlPage page="accountSupport" />;
}
