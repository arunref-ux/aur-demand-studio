import { createFileRoute } from "@tanstack/react-router";
import { CataloguePage } from "@/components/studio/catalogue";
import { routeHead } from "@/components/studio/shared";
export const Route = createFileRoute("/catalogue")({
  head: () => routeHead("Question Catalogue", "Curate questions shared with program participants."),
  component: Page,
});
function Page() {
  return <CataloguePage />;
}
