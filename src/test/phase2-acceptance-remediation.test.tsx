import { afterEach, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { seed } from "@/lib/studio/seed";
import { StudioProvider, useStudio } from "@/lib/studio/store";
import {
  addFeedback,
  assignReview,
  contextStatus,
  identity,
  LAB_VERSION,
  MockExperimentationService,
  partnerContributions,
  partnerExperiments,
  partnerSubmit,
  publishReview,
  recordValidation,
  restoreLab,
  seedLab,
  withPhase2Domain,
  type Lab,
} from "@/lib/studio/lab";

const ar = identity("USR-AR");
const km = identity("PTN-KM");
const er = identity("PTN-ER");
const labKey = "aurumi-phase2-lab-v1";

function setup() {
  const { domain: base, repository } = seed();
  const domain = withPhase2Domain(base);
  const lab = seedLab(domain);
  return { domain, repository, lab, svc: new MockExperimentationService(lab, domain) };
}

afterEach(() => {
  cleanup();
  localStorage.clear();
});

it("grants individual revisions and checks their actual evidence for reads and decisions", () => {
  const { lab, svc } = setup();
  const restricted = lab.environments.find((e) => e.id === "TALLY-IN-02")!;
  restricted.authorizedOrgIds = [er.orgId];
  const experiment = svc.create(ar, {
    demandId: "DEM-P05",
    environmentId: "AURUMI-TASKS-SIM",
    methodId: "MTH-TASK-SIM-1",
    question: "Propose collection tasks",
    parameters: { sourceEnvironmentId: restricted.id },
  });
  const first = svc.run(experiment.id, ar);
  const second = svc.run(experiment.id, ar, { parameters: { sourceEnvironmentId: "TALLY-IN-01" } });
  publishReview(lab, ar, experiment.id);
  assignReview(lab, ar, experiment.id, km.orgId, second.id);
  expect(() => assignReview(lab, ar, experiment.id, km.orgId, first.id)).toThrow(
    /test environments/,
  );
  const deniedReview = { experimentId: experiment.id, revisionId: first.id, comments: "Hidden" };
  addFeedback(lab, ar, { ...deniedReview, type: "Satisfactory", visibility: "Program Shared" });
  expect(() => addFeedback(lab, km, { ...deniedReview, type: "Satisfactory" })).toThrow(
    /not assigned/,
  );
  expect(() =>
    recordValidation(lab, km, {
      ...deniedReview,
      dimension: "Business validation",
      decision: "Accepted",
    }),
  ).toThrow(/not assigned/);

  const visible = () => partnerExperiments(lab, km).find((e) => e.id === experiment.id);
  expect(visible()?.runs.map((r) => r.id)).toEqual([second.id]);
  expect(visible()?.feedback).toEqual([]);
  expect(JSON.stringify(visible())).not.toContain(restricted.id);
  expect(first.parameters["sourceEnvironmentId"]).toBe(restricted.id);
  expect(first.relatedFixtures).toEqual(["FX-TALLY-IN-02@1.0.0"]);

  const third = svc.run(experiment.id, ar);
  expect(visible()?.runs.map((r) => r.id)).toEqual([second.id]);
  assignReview(lab, ar, experiment.id, km.orgId, third.id);
  expect(visible()?.runs.map((r) => r.id)).toEqual([second.id, third.id]);
  assignReview(lab, ar, experiment.id, er.orgId, first.id);
  expect(
    partnerExperiments(lab, er)
      .find((e) => e.id === experiment.id)
      ?.runs.map((r) => r.id),
  ).toEqual([first.id]);
  expect(experiment.runs).toHaveLength(3);
  lab.environments.find((e) => e.id === "TALLY-IN-01")!.authorizedOrgIds = [er.orgId];
  expect(visible()).toBeUndefined();
});

it("migrates saved version-1 browser records in place and retains them on reload", () => {
  const { domain, repository, lab, svc } = setup();
  const contribution = partnerSubmit(lab, domain, km, {
    text: "Preserve my existing contribution",
    kind: "Question",
    programId: "PRG-001",
    suggestedPriority: "Medium",
    context: "",
  });
  const out = svc.explore(km, {
    programId: "PRG-001",
    environmentId: "TALLY-IN-01",
    question: "Which customer invoices are overdue? Private original wording",
  });
  if ("unsupported" in out) throw new Error(out.unsupported);
  const experimentId = out.experiment.id;
  const versionOne = {
    ...lab,
    version: 1,
    experiments: lab.experiments.map(
      ({ visibility: _visibility, originOrgId: _origin, sharedQuestion: _shared, ...exp }) => ({
        ...exp,
        runs: exp.runs.map(({ reviewOrgIds: _reviewers, ...run }) => run),
      }),
    ),
    marks: lab.marks.map(({ publishedForPartners: _published, ...mark }) => mark),
  };
  versionOne.experiments.find((e) => e.id === experimentId)!.assignedOrgIds = [km.orgId, er.orgId];
  localStorage.setItem("aurumi-demand-domain-v1", JSON.stringify(domain));
  localStorage.setItem("aurumi-external-ai-mock-v1", JSON.stringify(repository));
  localStorage.setItem(labKey, JSON.stringify(versionOne));

  function Probe() {
    const state = useStudio();
    return <div>{state.lab.experiments.find((e) => e.id === experimentId)?.id}</div>;
  }
  const view = render(
    <StudioProvider>
      <Probe />
    </StudioProvider>,
  );
  expect(screen.getByText(experimentId)).toBeVisible();
  const restored = JSON.parse(localStorage.getItem(labKey)!) as Lab;
  expect(restored.version).toBe(LAB_VERSION);
  expect(restored.feedback).toEqual(versionOne.feedback);
  expect(restored.validations).toEqual(versionOne.validations);
  expect(restored.marks).toEqual(versionOne.marks);
  expect(restored.environments).toEqual(versionOne.environments);
  expect(restored.experiments.map((e) => e.id)).toEqual(versionOne.experiments.map((e) => e.id));
  restored.experiments.forEach((e, i) => {
    expect(e.runs).toEqual(
      versionOne.experiments[i]!.runs.map((r) => ({ ...r, reviewOrgIds: [] })),
    );
  });
  expect(partnerExperiments(restored, km).map((e) => e.id)).toEqual([experimentId]);
  expect(partnerExperiments(restored, er)).toEqual([]);
  expect(JSON.parse(localStorage.getItem("aurumi-demand-domain-v1")!).submissions).toContainEqual(
    contribution,
  );
  expect(restoreLab(restored)).toBe(restored);
  view.unmount();
  render(
    <StudioProvider>
      <Probe />
    </StudioProvider>,
  );
  expect(screen.getByText(experimentId)).toBeVisible();
  expect(JSON.parse(localStorage.getItem(labKey)!)).toEqual(restored);
});

it("isolates published partner progress from another organization's private decision", () => {
  const { lab, domain } = setup();
  const exp = lab.experiments.find((e) => e.demandId === "DEM-P02" && e.context === "TallyPrime")!;
  const revisionId = exp.runs.at(-1)!.id;
  const sub = domain.submissions.find((s) => s.id === "SUB-P2-001")!;
  sub.demandId = exp.demandId;
  sub.status = "Linked to Demand";
  const northstarProgress = () =>
    partnerContributions(lab, domain, km).find((s) => s.id === sub.id)?.progress;
  const review = (actor: typeof km) => partnerExperiments(lab, actor).find((e) => e.id === exp.id);
  const latest = () => review(km)?.runs.at(-1);
  expect(northstarProgress()).toBe("Accepted");
  expect(latest()?.validated).toBe(true);
  assignReview(lab, ar, exp.id, er.orgId, revisionId);
  recordValidation(lab, er, {
    experimentId: exp.id,
    revisionId,
    dimension: "Business validation",
    decision: "Changes Requested",
    comments: "Meridian private objection",
  });
  expect(contextStatus(lab, exp.demandId, exp.context).validated).toBe(false);
  expect(northstarProgress()).toBe("Accepted");
  expect(latest()?.validated).toBe(true);
  expect(review(er)?.runs.at(-1)?.validated).toBe(false);
  expect(JSON.stringify(review(km))).not.toContain("Meridian private objection");
});
