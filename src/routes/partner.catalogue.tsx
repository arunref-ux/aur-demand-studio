import { createFileRoute } from "@tanstack/react-router";
import { PartnerCataloguePage } from "@/components/studio/partner";
import { routeHead } from "@/components/studio/shared";
export const Route = createFileRoute("/partner/catalogue")({
  head: () => routeHead("Partner Question Catalogue", "Questions shared with your programs."),
  component: Page,
});
function Page() {
  return <PartnerCataloguePage />;
}
