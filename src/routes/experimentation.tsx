import { createFileRoute } from "@tanstack/react-router";
import { ExperimentationPage } from "@/components/studio/experimentation";
import { routeHead } from "@/components/studio/shared";
export const Route = createFileRoute("/experimentation")({
  validateSearch: (input: Record<string, unknown>): { id?: string; revision?: string } => {
    const result: { id?: string; revision?: string } = {};
    if (typeof input["id"] === "string") result.id = input["id"];
    if (typeof input["revision"] === "string") result.revision = input["revision"];
    return result;
  },
  head: () =>
    routeHead(
      "Experimentation",
      "Experimentation workbench using approved synthetic test environments.",
    ),
  component: Page,
});
function Page() {
  const search = Route.useSearch();
  return (
    <ExperimentationPage initialId={search.id ?? ""} initialRevision={search.revision ?? ""} />
  );
}
