import { createFileRoute } from "@tanstack/react-router";
import { Overview } from "@/components/studio/overview";
import { routeHead } from "@/components/studio/shared";
export const Route = createFileRoute("/")({
  head: () =>
    routeHead(
      "Overview",
      "A live overview of synthetic business intelligence demand and AI entity discovery.",
    ),
  component: Page,
});
function Page() {
  return <Overview />;
}
