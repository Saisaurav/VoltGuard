import { createFileRoute } from "@tanstack/react-router";

import { PublicFooter } from "@/components/PublicChrome";
import { StaticHtmlPage, getPageHead } from "@/components/StaticHtmlPage";

export const Route = createFileRoute("/legal/warranty")({
  head: () => getPageHead("warranty"),
  component: Page,
});

function Page() {
  return (
    <>
      <StaticHtmlPage page="warranty" />
      <PublicFooter />
    </>
  );
}
