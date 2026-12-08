import { createFileRoute } from "@tanstack/react-router";

import { PublicFooter } from "@/components/PublicChrome";
import { StaticHtmlPage, getPageHead } from "@/components/StaticHtmlPage";

export const Route = createFileRoute("/enquire")({
  head: () => getPageHead("enquire"),
  component: Page,
});

function Page() {
  return (
    <>
      <StaticHtmlPage page="enquire" />
      <PublicFooter />
    </>
  );
}
