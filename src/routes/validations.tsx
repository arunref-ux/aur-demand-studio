import { createFileRoute } from "@tanstack/react-router";
import { ValidationsPage } from "@/components/studio/validations";
import { routeHead } from "@/components/studio/shared";
export const Route = createFileRoute("/validations")({
  validateSearch: (input: Record<string, unknown>): { revision?: string } =>
    typeof input["revision"] === "string" ? { revision: input["revision"] } : {},
  head: () =>
    routeHead("Validations", "Business, data and technical validation per implementation context."),
  component: Page,
});
function Page() {
  const { revision } = Route.useSearch();
  return <ValidationsPage revision={revision ?? ""} />;
}
