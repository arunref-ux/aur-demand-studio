import { createFileRoute } from "@tanstack/react-router";
import { AdministrationPage } from "@/components/studio/administration";
import { routeHead } from "@/components/studio/shared";
export const Route = createFileRoute("/administration")({
  head: () =>
    routeHead(
      "Administration",
      "Manage synthetic identities and clearly identified mock integration configuration.",
    ),
  component: Page,
});
function Page() {
  return <AdministrationPage />;
}
