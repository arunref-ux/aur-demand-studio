import { createFileRoute } from "@tanstack/react-router";
import { EvaluationPage } from "@/components/studio/golden-cases";
import { routeHead } from "@/components/studio/shared";
export const Route = createFileRoute("/evaluation")({
  validateSearch: (input: Record<string, unknown>): { id?: string } =>
    typeof input["id"] === "string" ? { id: input["id"] } : {},
  head: () =>
    routeHead(
      "Golden Evaluation Cases",
      "Review synthetic Golden Cases, independent verification and AI Studio Evaluation dataset references.",
    ),
  component: Page,
});
function Page() {
  const search = Route.useSearch();
  return <EvaluationPage initialId={search.id ?? ""} />;
}
