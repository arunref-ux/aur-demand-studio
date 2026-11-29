import { createFileRoute } from "@tanstack/react-router";
import { DiscoveryPage } from "@/components/studio/discovery";
import { routeHead } from "@/components/studio/shared";
export const Route = createFileRoute("/discovery")({
  validateSearch: (input: Record<string, unknown>): { kind?: string; filter?: string } => {
    const result: { kind?: string; filter?: string } = {};
    if (typeof input["kind"] === "string") result.kind = input["kind"];
    if (typeof input["filter"] === "string") result.filter = input["filter"];
    return result;
  },
  head: () =>
    routeHead(
      "Discovery",
      "Explore authoritative mock AI Studio Topics, Intents, Utterances and Business Skills.",
    ),
  component: Page,
});
function Page() {
  const search = Route.useSearch();
  return <DiscoveryPage initialKind={search.kind ?? ""} initialFilter={search.filter ?? ""} />;
}
