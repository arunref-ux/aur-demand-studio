import { createFileRoute } from "@tanstack/react-router";
import { ReviewsPage } from "@/components/studio/partner";
import { routeHead } from "@/components/studio/shared";
export const Route = createFileRoute("/partner/reviews")({
  head: () => routeHead("My Reviews", "Experimental answers assigned for review."),
  component: Page,
});
function Page() {
  return <ReviewsPage />;
}
