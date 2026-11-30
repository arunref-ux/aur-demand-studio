import { createFileRoute } from "@tanstack/react-router";
import { ExperimentationPage } from "@/components/studio/experimentation";
import { routeHead } from "@/components/studio/shared";
export const Route = createFileRoute("/experimentation")({
  head: () =>
    routeHead(
      "Experimentation",
      "Experimentation workbench using approved synthetic test environments.",
    ),
  component: Page,
});
function Page() {
  return <ExperimentationPage />;
}
