import { createFileRoute } from "@tanstack/react-router";
import { DeferredPage } from "@/components/studio/administration";
import { routeHead } from "@/components/studio/shared";
export const Route = createFileRoute("/validations")({
  head: () =>
    routeHead(
      "Validations",
      "Partner and domain validation, Golden Cases and evaluation execution are not part of Phase 1.",
    ),
  component: Page,
});
function Page() {
  return (
    <DeferredPage
      title="Validations"
      phase={3}
      description="Partner and domain validation, Golden Cases and evaluation execution are not part of Phase 1."
    />
  );
}
