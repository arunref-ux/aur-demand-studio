import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { GraduationPage } from "@/components/studio/graduation";
import { StudioProvider } from "@/lib/studio/store";
import { seed } from "@/lib/studio/seed";
import type { Phase3 } from "@/lib/studio/graduation";

vi.mock("@tanstack/react-router", () => ({
  Link: ({ children, to }: { children: React.ReactNode; to: string }) => (
    <a href={to}>{children}</a>
  ),
}));

afterEach(() => {
  cleanup();
  localStorage.clear();
});

it("AC-45 drafts and submits a specification gap without an experiment from Graduation", () => {
  const { domain } = seed();
  domain.demands.push({
    ...domain.demands[0]!,
    id: "DEM-GAP",
    title: "Missing connector permission reference",
    connectors: [],
    entityIds: [],
  });
  localStorage.setItem("aurumi-demand-domain-v1", JSON.stringify(domain));
  render(
    <StudioProvider>
      <GraduationPage />
    </StudioProvider>,
  );
  const row = screen.getByRole("row", { name: /Missing connector permission reference/ });
  fireEvent.click(within(row).getByRole("button", { name: "Draft handoff" }));
  const draft = within(screen.getByRole("dialog"));
  fireEvent.change(draft.getByRole("textbox", { name: "Affected connector or application" }), {
    target: { value: "QuickBooks Online" },
  });
  fireEvent.change(draft.getByRole("textbox", { name: "Required functionality" }), {
    target: { value: "Document the missing read scope." },
  });
  fireEvent.click(draft.getByRole("button", { name: "Save draft" }));
  fireEvent.click(
    within(screen.getByRole("dialog")).getByRole("button", { name: "Submit handoff" }),
  );
  const state = JSON.parse(localStorage.getItem("aurumi-phase3-v1")!) as Phase3;
  expect(state.handoffs[0]).toMatchObject({
    status: "Submitted",
    package: {
      demandId: "DEM-GAP",
      context: "QuickBooks Online",
      destination: "DevHarmony",
      kind: "Specification Gap",
      revisionId: "",
    },
  });
  expect(state.handoffs[0]?.downstreamId).toMatch(/^ENG-/);
});
