import { createFileRoute } from "@tanstack/react-router";
import { DemandsPage } from "@/components/studio/demands";
import { routeHead } from "@/components/studio/shared";
export const Route = createFileRoute("/demands")({
  validateSearch: (input: Record<string, unknown>): { id?: string } => {
    const result: { id?: string } = {};
    if (typeof input["id"] === "string") result.id = input["id"];
    return result;
  },
  head: () =>
    routeHead(
      "Consolidated Demands",
      "Explore distinct business requirements and preserve supporting submission evidence.",
    ),
  component: Page,
});
function Page() {
  const search = Route.useSearch();
  return <DemandsPage key={search.id} initialId={search.id ?? ""} />;
}
