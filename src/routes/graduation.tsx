import { createFileRoute } from "@tanstack/react-router";
import { DeferredPage } from "@/components/studio/administration";
import { routeHead } from "@/components/studio/shared";
export const Route = createFileRoute("/graduation")({
  head: () =>
    routeHead(
      "Graduation",
      "Engineering handoff and graduation will advance the same authoritative entity IDs after the required future gates.",
    ),
  component: Page,
});
function Page() {
  return (
    <DeferredPage
      title="Graduation"
      phase={4}
      description="Engineering handoff and graduation will advance the same authoritative entity IDs after the required future gates."
    />
  );
}
