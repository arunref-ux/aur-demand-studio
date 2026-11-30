import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { DiscoveryPage } from "@/components/studio/discovery";
import { StudioProvider } from "@/lib/studio/store";
import type { Repository } from "@/lib/studio/model";

afterEach(() => {
  cleanup();
  localStorage.clear();
});

it("AC-09 exposes QuickBooks Explore and preserves published Tally, lifecycle and ID through the UI", async () => {
  localStorage.clear();
  render(
    <StudioProvider>
      <DiscoveryPage />
    </StudioProvider>,
  );
  fireEvent.click(await screen.findByRole("button", { name: "Open INT-012" }));
  const dialog = await screen.findByRole("dialog");
  fireEvent.click(within(dialog).getByRole("tab", { name: "Connector maturity" }));
  const quickBooks = within(dialog).getByText("QuickBooks Online").closest(".history-item");
  const tally = within(dialog).getByText("TallyPrime").closest(".history-item");
  if (!(quickBooks instanceof HTMLElement) || !(tally instanceof HTMLElement))
    throw new Error("Expected connector maturity rows");
  const explore = within(quickBooks).getByRole("button", { name: "Explore" });
  expect(explore).toBeEnabled();
  expect(within(quickBooks).getByText("Not Started")).toBeInTheDocument();
  fireEvent.click(explore);
  expect(within(quickBooks).getByText("Under Exploration")).toBeInTheDocument();
  expect(explore).toBeDisabled();
  expect(within(tally).getByText("Published")).toBeInTheDocument();
  expect(within(tally).getByRole("button", { name: "Explore" })).toBeDisabled();
  expect(within(dialog).getByText("INT-012")).toBeInTheDocument();
  await waitFor(() => {
    const raw = localStorage.getItem("aurumi-external-ai-mock-v1");
    if (!raw) throw new Error("Expected persisted reference");
    const repository = JSON.parse(raw) as Repository;
    const demo = repository.entities.find((entity) => entity.id === "INT-012");
    expect(demo?.status).toBe("Published");
    expect(demo?.coverage["TallyPrime"]).toBe("Published");
    expect(demo?.coverage["QuickBooks Online"]).toBe("Under Exploration");
  });
});
