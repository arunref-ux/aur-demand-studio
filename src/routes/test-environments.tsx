import { createFileRoute } from "@tanstack/react-router";
import { DeferredPage } from "@/components/studio/administration";
import { routeHead } from "@/components/studio/shared";
export const Route = createFileRoute("/test-environments")({
  head: () =>
    routeHead(
      "Test Environments",
      "Dedicated synthetic test environments and experimentation configuration are deferred to Phase 2.",
    ),
  component: Page,
});
function Page() {
  return (
    <DeferredPage
      title="Test Environments"
      phase={2}
      description="Dedicated synthetic test environments and experimentation configuration are deferred to Phase 2."
    />
  );
}
