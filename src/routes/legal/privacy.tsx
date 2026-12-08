import { createFileRoute } from "@tanstack/react-router";

import { PublicFooter } from "@/components/PublicChrome";
import { StaticHtmlPage, getPageHead } from "@/components/StaticHtmlPage";

export const Route = createFileRoute("/legal/privacy")({
  head: () => getPageHead("privacy"),
  component: Page,
});

function Page() {
  return (
    <>
      <StaticHtmlPage page="privacy" />
      <PublicFooter />
    </>
  );
}
