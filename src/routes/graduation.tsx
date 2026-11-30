import { createFileRoute } from "@tanstack/react-router";
import { GraduationPage } from "@/components/studio/graduation";
import { routeHead } from "@/components/studio/shared";
export const Route = createFileRoute("/graduation")({
  validateSearch: (input: Record<string, unknown>): { id?: string } =>
    typeof input["id"] === "string" ? { id: input["id"] } : {},
  head: () =>
    routeHead(
      "Graduation",
      "Context-specific evaluation readiness, engineering handoffs and simulated implementation progress.",
    ),
  component: Page,
});
function Page() {
  const search = Route.useSearch();
  return <GraduationPage initialId={search.id ?? ""} />;
}
