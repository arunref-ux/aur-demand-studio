import { createFileRoute } from "@tanstack/react-router";
import { ArchivePage } from "@/components/studio/administration";
import { routeHead } from "@/components/studio/shared";
export const Route = createFileRoute("/archive")({
  head: () => routeHead("Archive", "Retained historical demand and submission records."),
  component: Page,
});
function Page() {
  return <ArchivePage />;
}
