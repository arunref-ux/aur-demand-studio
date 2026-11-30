import { createFileRoute } from "@tanstack/react-router";
import { ProgressPage } from "@/components/studio/partner";
import { routeHead } from "@/components/studio/shared";
export const Route = createFileRoute("/partner/progress")({
  head: () => routeHead("Progress", "Progress of your contributions."),
  component: Page,
});
function Page() {
  return <ProgressPage />;
}
