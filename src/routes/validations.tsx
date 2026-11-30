import { createFileRoute } from "@tanstack/react-router";
import { ValidationsPage } from "@/components/studio/validations";
import { routeHead } from "@/components/studio/shared";
export const Route = createFileRoute("/validations")({
  head: () =>
    routeHead("Validations", "Business, data and technical validation per implementation context."),
  component: Page,
});
function Page() {
  return <ValidationsPage />;
}
