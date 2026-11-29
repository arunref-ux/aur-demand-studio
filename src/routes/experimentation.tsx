import { createFileRoute } from "@tanstack/react-router";
import { DeferredPage } from "@/components/studio/administration";
import { routeHead } from "@/components/studio/shared";
export const Route = createFileRoute("/experimentation")({
  head: () =>
    routeHead(
      "Experimentation",
      "Experimentation workbench, execution and business hypotheses are deferred to Phase 2.",
    ),
  component: Page,
});
function Page() {
  return (
    <DeferredPage
      title="Experimentation"
      phase={2}
      description="Experimentation workbench, execution and business hypotheses are deferred to Phase 2."
    />
  );
}
