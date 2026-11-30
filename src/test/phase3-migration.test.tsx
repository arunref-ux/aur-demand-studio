import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen, waitFor, fireEvent } from "@testing-library/react";
import { seed } from "@/lib/studio/seed";
import { seedLab, withPhase2Domain, type Lab } from "@/lib/studio/lab";
import { StudioProvider, useStudio } from "@/lib/studio/store";
import type { Phase3 } from "@/lib/studio/graduation";
import type { EvaluationRepository } from "@/lib/studio/evaluation";
afterEach(() => {
  cleanup();
  localStorage.clear();
});
it("AC-44 adds Phase 3 persistence without altering any accepted Phase 2 record or revision permission", async () => {
  const seeded = seed();
  const domain = withPhase2Domain(seeded.domain);
  const lab = seedLab(domain);
  lab.identityId = "USR-MC";
  const existingExperiment = lab.experiments[0];
  if (existingExperiment) existingExperiment.internalNotes = "Existing engineering note";
  localStorage.setItem("aurumi-demand-domain-v1", JSON.stringify(domain));
  localStorage.setItem("aurumi-external-ai-mock-v1", JSON.stringify(seeded.repository));
  localStorage.setItem("aurumi-phase2-lab-v1", JSON.stringify(lab));
  function Probe() {
    const s = useStudio();
    return (
      <div>
        <span>{s.identity.id}</span>
        <span>{s.phase3.handoffs.length} handoffs</span>
        <span>{s.evaluation.cases().length} cases</span>
      </div>
    );
  }
  const view = render(
    <StudioProvider>
      <Probe />
    </StudioProvider>,
  );
  await screen.findByText("USR-MC");
  await waitFor(() => {
    expect(JSON.parse(localStorage.getItem("aurumi-phase2-lab-v1") ?? "{}") as Lab).toEqual(lab);
    expect(JSON.parse(localStorage.getItem("aurumi-demand-domain-v1") ?? "{}")).toEqual(domain);
  });
  const p3 = JSON.parse(localStorage.getItem("aurumi-phase3-v1") ?? "{}") as Phase3;
  const evaluation = JSON.parse(
    localStorage.getItem("aurumi-evaluation-mock-v1") ?? "{}",
  ) as EvaluationRepository;
  expect(p3).toEqual({ version: 1, handoffs: [], caseRefs: [] });
  expect(evaluation.cases.length).toBe(9);
  view.unmount();
  render(
    <StudioProvider>
      <Probe />
    </StudioProvider>,
  );
  await screen.findByText("USR-MC");
  expect(JSON.parse(localStorage.getItem("aurumi-phase2-lab-v1") ?? "{}")).toEqual(lab);
  expect(JSON.parse(localStorage.getItem("aurumi-evaluation-mock-v1") ?? "{}")).toEqual(evaluation);
});
it("an atomic failed acceptance does not save partial mock lifecycle mutations", async () => {
  function Probe() {
    const s = useStudio();
    return (
      <>
        <button
          onClick={() => {
            try {
              s.transact(({ ai }) => {
                ai.beginDevelopment("INT-008", "QuickBooks Online");
                throw new Error("Engineering service failure");
              });
            } catch {
              /* Expected failure; transaction is discarded. */
            }
          }}
        >
          Fail atomic transaction
        </button>
        <span>{s.ai.coverage("INT-008")["QuickBooks Online"]}</span>
      </>
    );
  }
  render(
    <StudioProvider>
      <Probe />
    </StudioProvider>,
  );
  fireEvent.click(screen.getByText("Fail atomic transaction"));
  expect(screen.getByText("Under Exploration")).toBeVisible();
  await waitFor(() => {
    const repository = JSON.parse(localStorage.getItem("aurumi-external-ai-mock-v1") ?? "{}");
    expect(
      repository.entities.find((e: { id: string }) => e.id === "INT-008").coverage[
        "QuickBooks Online"
      ],
    ).toBe("Under Exploration");
  });
});

it("invalid Phase 3 storage is left untouched instead of resetting accepted browser records", async () => {
  const seeded = seed();
  const domain = withPhase2Domain(seeded.domain);
  const lab = seedLab(domain);
  const invalid = '{"version":99,"handoffs":[]}';
  localStorage.setItem("aurumi-demand-domain-v1", JSON.stringify(domain));
  localStorage.setItem("aurumi-external-ai-mock-v1", JSON.stringify(seeded.repository));
  localStorage.setItem("aurumi-phase2-lab-v1", JSON.stringify(lab));
  localStorage.setItem("aurumi-phase3-v1", invalid);
  function Probe() {
    const s = useStudio();
    return <div>{s.storageError}</div>;
  }
  render(
    <StudioProvider>
      <Probe />
    </StudioProvider>,
  );
  await screen.findByText(
    "Browser storage could not be restored. Saved records were left unchanged.",
  );
  expect(localStorage.getItem("aurumi-phase3-v1")).toBe(invalid);
  expect(JSON.parse(localStorage.getItem("aurumi-phase2-lab-v1") ?? "{}")).toEqual(lab);
});
