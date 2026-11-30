import { createFileRoute } from "@tanstack/react-router";
import { ExplorePage } from "@/components/studio/partner";
import { routeHead } from "@/components/studio/shared";
export const Route = createFileRoute("/partner/explore")({
  validateSearch: (input: Record<string, unknown>): { item?: string } =>
    typeof input["item"] === "string" ? { item: input["item"] } : {},
  head: () => routeHead("Explore with Aura", "Experimental partner exploration."),
  component: Page,
});
function Page() {
  const { item } = Route.useSearch();
  return <ExplorePage key={item ?? ""} catalogueItemId={item ?? ""} />;
}
