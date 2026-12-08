import { createFileRoute } from "@tanstack/react-router";

import { StaticHtmlPage, getPageHead } from "@/components/StaticHtmlPage";

export const Route = createFileRoute("/applications")({
  head: () => getPageHead("applications"),
  component: Page,
});

function Page() {
  return <StaticHtmlPage page="applications" />;
}
