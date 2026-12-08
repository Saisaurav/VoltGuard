import { createFileRoute } from "@tanstack/react-router";

import { StaticHtmlPage, getPageHead } from "@/components/StaticHtmlPage";

export const Route = createFileRoute("/account/")({
  head: () => getPageHead("account"),
  component: Page,
});

function Page() {
  return <StaticHtmlPage page="account" />;
}
