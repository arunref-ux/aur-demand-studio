import { createFileRoute } from "@tanstack/react-router";
import { ProgramsPage } from "@/components/studio/programs";
import { routeHead } from "@/components/studio/shared";
export const Route = createFileRoute("/programs")({
  validateSearch: (input: Record<string, unknown>): { id?: string; status?: string } => {
    const result: { id?: string; status?: string } = {};
    if (typeof input["id"] === "string") result.id = input["id"];
    if (typeof input["status"] === "string") result.status = input["status"];
    return result;
  },
  head: () =>
    routeHead(
      "Demand Programs",
      "Collaborative intelligence discovery across industries and applications.",
    ),
  component: Page,
});
function Page() {
  const search = Route.useSearch();
  return <ProgramsPage initialId={search.id ?? ""} initialStatus={search.status ?? ""} />;
}
