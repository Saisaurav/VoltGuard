import { createFileRoute } from "@tanstack/react-router";

import { PublicFooter } from "@/components/PublicChrome";
import { StaticHtmlPage, getPageHead } from "@/components/StaticHtmlPage";

export const Route = createFileRoute("/legal/data")({
  head: () => getPageHead("data"),
  component: Page,
});

function Page() {
  return (
    <>
      <StaticHtmlPage page="data" />
      <PublicFooter />
    </>
  );
}
