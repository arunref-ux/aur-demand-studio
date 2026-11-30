import { createFileRoute } from "@tanstack/react-router";
import { TestEnvironmentsPage } from "@/components/studio/environments";
import { routeHead } from "@/components/studio/shared";
export const Route = createFileRoute("/test-environments")({
  head: () => routeHead("Test Environments", "Approved synthetic test environments and fixtures."),
  component: Page,
});
function Page() {
  return <TestEnvironmentsPage />;
}
