import { createFileRoute } from "@tanstack/react-router";

import { StaticHtmlPage, getPageHead } from "@/components/StaticHtmlPage";

export const Route = createFileRoute("/account/devices")({
  head: () => getPageHead("accountDevices"),
  component: Page,
});

function Page() {
  return <StaticHtmlPage page="accountDevices" />;
}
