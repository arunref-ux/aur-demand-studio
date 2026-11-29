import { createFileRoute } from "@tanstack/react-router";
import { InboxPage } from "@/components/studio/submissions";
import { routeHead } from "@/components/studio/shared";
export const Route = createFileRoute("/inbox")({
  validateSearch: (input: Record<string, unknown>): { status?: string; q?: string } => {
    const result: { status?: string; q?: string } = {};
    if (typeof input["status"] === "string") result.status = input["status"];
    if (typeof input["q"] === "string") result.q = input["q"];
    return result;
  },
  head: () =>
    routeHead("Demand Inbox", "Capture and triage original business intelligence submissions."),
  component: Page,
});
function Page() {
  const search = Route.useSearch();
  return <InboxPage initialStatus={search.status ?? ""} initialQuery={search.q ?? ""} />;
}
