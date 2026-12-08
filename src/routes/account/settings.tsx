import { createFileRoute } from "@tanstack/react-router";

import { StaticHtmlPage, getPageHead } from "@/components/StaticHtmlPage";

export const Route = createFileRoute("/account/settings")({
  head: () => getPageHead("accountSettings"),
  component: Page,
});

function Page() {
  return <StaticHtmlPage page="accountSettings" />;
}
