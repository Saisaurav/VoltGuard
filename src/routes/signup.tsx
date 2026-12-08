import { createFileRoute } from "@tanstack/react-router";

import { StaticHtmlPage, getPageHead } from "@/components/StaticHtmlPage";

export const Route = createFileRoute("/signup")({
  head: () => getPageHead("signup"),
  component: Page,
});

function Page() {
  return <StaticHtmlPage page="signup" />;
}
