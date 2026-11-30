import { createFileRoute } from "@tanstack/react-router";
import { ContributionsPage } from "@/components/studio/partner";
import { routeHead } from "@/components/studio/shared";
export const Route = createFileRoute("/partner/contributions")({
  head: () => routeHead("My Contributions", "Your organization's contributions."),
  component: Page,
});
function Page() {
  return <ContributionsPage />;
}
