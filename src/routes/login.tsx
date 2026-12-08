import { createFileRoute } from "@tanstack/react-router";

import { StaticHtmlPage, getPageHead } from "@/components/StaticHtmlPage";

export const Route = createFileRoute("/login")({
  head: () => getPageHead("login"),
  component: Page,
});

function Page() {
  return <StaticHtmlPage page="login" />;
}
