import { createFileRoute } from "@tanstack/react-router";
import { PartnerProgramsPage } from "@/components/studio/partner";
import { routeHead } from "@/components/studio/shared";
export const Route = createFileRoute("/partner/")({
  head: () => routeHead("My Programs", "Partner workspace programs."),
  component: Page,
});
function Page() {
  return <PartnerProgramsPage />;
}
