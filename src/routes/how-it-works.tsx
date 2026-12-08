import { createFileRoute } from "@tanstack/react-router";

import { StaticHtmlPage, getPageHead } from "@/components/StaticHtmlPage";

export const Route = createFileRoute("/how-it-works")({
  head: () => getPageHead("howItWorks"),
  component: Page,
});

function Page() {
  return <StaticHtmlPage page="howItWorks" />;
}
