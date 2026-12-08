import { createFileRoute } from "@tanstack/react-router";

import { PublicFooter } from "@/components/PublicChrome";
import { StaticHtmlPage } from "@/components/StaticHtmlPage";

const title = "VoltGuard | Non-contact AC high-voltage detector prototype";
const description =
  "Prototype non-contact AC high-voltage detection for forest staff, linemen and field crews. A warning aid only, not a certified voltage tester.";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title },
      { name: "description", content: description },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <>
      <StaticHtmlPage page="home" />
      <PublicFooter />
    </>
  );
}
