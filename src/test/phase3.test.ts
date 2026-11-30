import { describe, expect, it } from "vitest";
import { seed } from "@/lib/studio/seed";
import { MockAIStudioService } from "@/lib/studio/services";
import {
  identity,
  seedLab,
  withPhase2Domain,
  recordValidation,
  markValidated,
  partnerContributions,
  assignReview,
  type Lab,
} from "@/lib/studio/lab";
import { MockEvaluationService, seedEvaluation, type CaseInput } from "@/lib/studio/evaluation";
import {
  initialPhase3,
  initialEngineering,
  MockHandoffService,
  caseFromRevision,
  readiness,
  createHandoff,
  submitHandoff,
  updateHandoff,
  activeContexts,
  graduationContexts,
  hasGraduationHistory,
  graduated,
  publishProgress,
  type HandoffInput,
  type HandoffStatus,
} from "@/lib/studio/graduation";
const ar = identity("USR-AR"),
  mc = identity("USR-MC"),
  km = identity("PTN-KM"),
  er = identity("PTN-ER");
function setup() {
  const s = seed();
  const domain = withPhase2Domain(s.domain),
    lab = seedLab(domain);
  const repository = seedEvaluation(),
    engineering = initialEngineering(),
    state = initialPhase3();
  const evaluation = new MockEvaluationService(repository),
    ai = new MockAIStudioService(s.repository),
    service = new MockHandoffService(engineering);
  const exp = lab.experiments.find((e) => e.demandId === "DEM-P02" && e.context === "TallyPrime");
  const run = exp?.runs.at(-1);
  if (!exp || !run) throw new Error("Missing seeded validated pilot");
  const input = {
    ...caseFromRevision(domain, lab, exp.id, run.id),
    humanReviewed: true,
    datasetIds: ["GDS-002"],
  };
  const hInput: HandoffInput = {
    demandId: "DEM-P02",
    context: "TallyPrime",
    destination: "AI Studio",
    kind: "Solution",
    dependencies: "Tally ageing and payment history",
    functionality: "Collections prioritization",
    sequencing: "",
  };
  const approve = (caseInput: CaseInput = input, request = "case-request") => {
    const c = evaluation.createCase(ar, caseInput, request);
    evaluation.review(mc, c.id);
    evaluation.approve(
      mc,
      c.id,
      true,
      "Independent reconciliation of invoice balances, ageing and payment history against FX-TALLY-IN-01@1.0.0.",
    );
    return evaluation.case(c.id);
  };
  const draft = (request = "handoff-request", options = hInput) =>
    createHandoff(state, domain, lab, evaluation, ai, ar, options, request);
  const submit = (h: ReturnType<typeof draft>) =>
    submitHandoff(state, domain, lab, evaluation, ai, service, ar, h.id);
  const update = (h: ReturnType<typeof draft>, status: HandoffStatus) =>
    updateHandoff(
      state,
      lab,
      service,
      ai,
      mc,
      h.id,
      status,
      "Synthetic engineering review",
      domain,
      evaluation,
    );
  return {
    domain,
    lab,
    repository,
    engineering,
    state,
    evaluation,
    ai,
    service,
    exp,
    run,
    input,
    hInput,
    approve,
    draft,
    submit,
    update,
  };
}
describe("Phase 3 acceptance AC-28–AC-45", () => {
  it("AC-28 returns an authoritative Draft with exact source and fixture references", () => {
    const s = setup();
    const c = s.evaluation.createCase(ar, s.input, "req");
    expect(c.id).toMatch(/^GCASE-/);
    expect(c.status).toBe("Draft");
    expect(c.revisionId).toBe(s.run.id);
    expect(c.fixtureId).toBe("FX-TALLY-IN-01");
    expect(c.fixtureVersion).toBe("1.0.0");
    expect(c.referenceDate).toBe("2026-10-31");
    expect(c.parameters).toEqual(s.run.parameters);
    expect(c.validationIds).toEqual(
      s.lab.validations.filter((v) => v.revisionId === s.run.id).map((v) => v.id),
    );
  });
  it("AC-29 associates one Case identity with multiple datasets", () => {
    const s = setup(),
      c = s.evaluation.createCase(ar, s.input, "req");
    s.evaluation.associate(ar, c.id, ["GDS-001", "GDS-003"]);
    expect(s.evaluation.case(c.id).datasetIds).toEqual(["GDS-002", "GDS-001", "GDS-003"]);
    expect(s.evaluation.dataset("GDS-001").caseIds).toEqual([c.id]);
    expect(s.repository.cases).toHaveLength(1);
  });
  it("AC-30 denies unverified or partner-approved Golden evidence", () => {
    const s = setup(),
      c = s.evaluation.createCase(ar, s.input, "req");
    s.evaluation.review(mc, c.id);
    expect(() => s.evaluation.approve(mc, c.id, false, "No verification")).toThrow(
      /Independent verification/,
    );
    expect(() => s.evaluation.approve(ar, c.id, true, "Self acceptance")).toThrow(
      /different authorized/,
    );
    expect(() => s.evaluation.approve(km, c.id, true, "Partner acceptance")).toThrow(
      /authorized Aurumi/,
    );
    expect(s.evaluation.approvalStatus(c.id)).toBe("Under Review");
  });
  it("AC-31 independently approves an applicable case through EvaluationService", () => {
    const s = setup(),
      c = s.approve();
    expect(s.evaluation.approvalStatus(c.id)).toBe("Approved / Golden");
    expect(c.verification?.by).toBe("USR-MC");
    expect(
      readiness(s.domain, s.lab, s.evaluation, s.ai, "DEM-P02", "TallyPrime", "AI Studio").ready,
    ).toBe(true);
  });
  it("AC-32 denies normal graduation after validation is invalidated", () => {
    const s = setup();
    s.approve();
    const h = s.draft();
    recordValidation(s.lab, ar, {
      experimentId: s.exp.id,
      revisionId: s.run.id,
      dimension: "Data verification",
      decision: "Changes Requested",
      comments: "Partial payment requires correction",
    });
    expect(() => s.submit(h)).toThrow(/Cannot graduate/);
    expect(h.status).toBe("Draft");
  });
  it("AC-33 denies missing, Draft or unrelated approved evaluation evidence", () => {
    const s = setup();
    const h = s.draft();
    expect(() => s.submit(h)).toThrow(/approved Golden/);
    s.evaluation.createCase(ar, s.input, "draft");
    expect(() => s.submit(h)).toThrow(/approved Golden/);
    s.approve({ ...s.input, fixtureVersion: "9.0.0" }, "wrong-fixture");
    expect(() => s.submit(h)).toThrow(/approved Golden/);
  });
  it("AC-34 submits an exact immutable package without fabricating acceptance", () => {
    const s = setup(),
      c = s.approve(),
      h = s.draft();
    const snapshot = structuredClone(h.package);
    s.submit(h);
    expect(h.status).toBe("Submitted");
    expect(h.downstreamId).toMatch(/^ENG-/);
    expect(h.package.goldenCaseIds).toEqual([c.id]);
    expect(h.package.destination).toBe("AI Studio");
    expect(h.package.revisionId).toBe(s.run.id);
    s.domain.demands.find((d) => d.id === "DEM-P02")?.history.push("Later edit");
    expect(h.package).toEqual(snapshot);
    expect(s.engineering.requests[0]?.package).toEqual(snapshot);
  });
  it("AC-35 engineering acceptance preserves AI identities", () => {
    const s = setup();
    s.approve();
    const h = s.draft();
    const before = s.ai.search("Intents").map((e) => e.id);
    s.submit(h);
    s.update(h, "Accepted");
    expect(s.ai.search("Intents").map((e) => e.id)).toEqual(before);
    expect(h.package.entityIds).toContain(s.exp.intentId);
    expect(h.status).toBe("Accepted");
  });
  it("AC-36 graduates Tally independently while QuickBooks stays active", () => {
    const s = setup();
    s.approve();
    const h = s.draft();
    s.submit(h);
    s.update(h, "Accepted");
    expect(graduated(s.state, "DEM-P02", "TallyPrime")).toBe(true);
    expect(graduated(s.state, "DEM-P02", "QuickBooks Online")).toBe(false);
    expect(
      activeContexts(s.domain, s.lab, s.state)
        .filter((c) => c.demandId === "DEM-P02")
        .map((c) => c.context),
    ).toEqual(["QuickBooks Online"]);
  });
  it("AC-37 preserves Published global lifecycle and Tally while adding QuickBooks development", () => {
    const s = setup();
    const idsBefore = s.ai.search("Intents").map((e) => e.id);
    s.ai.beginDevelopment("INT-008", "QuickBooks Online");
    expect(s.ai.lifecycle("INT-008")).toBe("Published");
    expect(s.ai.coverage("INT-008")["TallyPrime"]).toBe("Published");
    expect(s.ai.coverage("INT-008")["QuickBooks Online"]).toBe("Under Development");
    expect(s.ai.search("Intents").map((e) => e.id)).toEqual(idsBefore);
  });
  it("AC-38 preserves draft and discovery data on mock service failure", () => {
    const s = setup();
    const before = structuredClone(s.domain);
    s.repository.unavailable = true;
    expect(() => s.evaluation.createCase(ar, s.input, "req")).toThrow(/unavailable/);
    expect(s.repository.cases).toHaveLength(0);
    s.repository.unavailable = false;
    s.approve();
    const h = s.draft();
    s.engineering.unavailable = true;
    s.submit(h);
    expect(h.status).toBe("Draft");
    expect(h.downstreamId).toBe("");
    expect(h.submissionError).toMatch(/retry/);
    expect(s.domain).toEqual(before);
    expect(s.engineering.requests).toEqual([]);
    s.engineering.unavailable = false;
    s.submit(h);
    expect(h.status).toBe("Submitted");
  });
  it("AC-39 retries Case, Dataset and handoff requests without duplicate identities", () => {
    const s = setup(),
      c = s.approve();
    expect(s.evaluation.createCase(ar, s.input, "case-request").id).toBe(c.id);
    expect(s.repository.cases).toHaveLength(1);
    const ds = s.evaluation.createDataset(
      ar,
      { name: "Multi-component regression", objective: "Regression coverage", description: "" },
      "dataset-req",
    );
    expect(
      s.evaluation.createDataset(
        ar,
        { name: "Multi-component regression", objective: "Regression coverage", description: "" },
        "dataset-req",
      ).id,
    ).toBe(ds.id);
    const h = s.draft();
    expect(s.draft().id).toBe(h.id);
    s.submit(h);
    const downstream = h.downstreamId;
    s.submit(h);
    expect(h.downstreamId).toBe(downstream);
    expect(s.engineering.requests).toHaveLength(1);
    expect(s.state.handoffs).toHaveLength(1);
  });
  it("AC-40 removes only graduated contexts and retains historical traceability", () => {
    const s = setup();
    s.approve();
    const h = s.draft();
    const history = structuredClone({
      experiments: s.lab.experiments,
      validations: s.lab.validations,
      submissions: s.domain.submissions,
    });
    s.submit(h);
    s.update(h, "Accepted");
    expect(
      activeContexts(s.domain, s.lab, s.state).some(
        (c) => c.demandId === "DEM-P02" && c.context === "TallyPrime",
      ),
    ).toBe(false);
    expect({
      experiments: s.lab.experiments,
      validations: s.lab.validations,
      submissions: s.domain.submissions,
    }).toEqual(history);
    expect(h.package.validationIds.length).toBeGreaterThan(0);
  });
  it("AC-41 returns the context to discovery without losing handoff history", () => {
    const s = setup();
    s.approve();
    const h = s.draft();
    s.submit(h);
    s.update(h, "Accepted");
    s.update(h, "Returned for Clarification");
    expect(
      activeContexts(s.domain, s.lab, s.state).some(
        (c) => c.demandId === "DEM-P02" && c.context === "TallyPrime",
      ),
    ).toBe(true);
    expect(h.history.map((x) => x.status)).toEqual([
      "Submitted",
      "Accepted",
      "Returned for Clarification",
    ]);
    expect(h.downstreamId).toMatch(/^ENG-/);
  });
  it("AC-42 retains own contributions with authorized progress and no engineering leakage", () => {
    const s = setup();
    const mine = s.domain.submissions.find((x) => x.id === "SUB-P2-001");
    if (!mine) throw new Error("Missing partner contribution");
    mine.demandId = "DEM-P02";
    mine.status = "Linked to Demand";
    mine.connector = "TallyPrime";
    s.approve();
    const h = s.draft();
    s.submit(h);
    s.update(h, "Accepted");
    s.update(h, "In Development");
    expect(
      partnerContributions(s.lab, s.domain, km).find((x) => x.id === mine.id)?.progress,
    ).not.toBe("In Development");
    publishProgress(s.state, s.lab, ar, h.id, km.orgId);
    const view = partnerContributions(s.lab, s.domain, km);
    expect(view.find((x) => x.id === mine.id)?.progress).toBe("In Development");
    expect(JSON.stringify(view)).not.toContain("Synthetic engineering review");
    expect(JSON.stringify(partnerContributions(s.lab, s.domain, er))).not.toContain(mine.question);
  });
  it("AC-43 publishes simulated Available in Aura only after downstream Released", () => {
    const s = setup();
    const mine = s.domain.submissions.find((x) => x.id === "SUB-P2-001");
    if (!mine) throw new Error("Missing contribution");
    mine.demandId = "DEM-P02";
    mine.status = "Linked to Demand";
    mine.connector = "TallyPrime";
    s.approve();
    const h = s.draft();
    s.submit(h);
    expect(() => publishProgress(s.state, s.lab, ar, h.id, km.orgId)).toThrow(
      /downstream solution status/,
    );
    s.update(h, "Accepted");
    s.update(h, "In Development");
    s.update(h, "Released");
    expect(
      partnerContributions(s.lab, s.domain, km).find((x) => x.id === mine.id)?.progress,
    ).not.toBe("Available in Aura");
    publishProgress(s.state, s.lab, ar, h.id, km.orgId);
    expect(s.lab.implementationPublications?.at(-1)?.simulated).toBe(true);
    expect(partnerContributions(s.lab, s.domain, km).find((x) => x.id === mine.id)?.progress).toBe(
      "Available in Aura",
    );
  });
  it("AC-45 Specification Gap routes to DevHarmony without AI graduation", () => {
    const s = setup();
    const h = s.draft("gap-request", {
      ...s.hInput,
      kind: "Specification Gap",
      destination: "DevHarmony",
      functionality: "Missing customer contact owner data",
    });
    s.submit(h);
    s.update(h, "Accepted");
    expect(h.package.destination).toBe("DevHarmony");
    expect(graduated(s.state, "DEM-P02", "TallyPrime")).toBe(false);
    expect(s.ai.coverage(s.exp.intentId)["TallyPrime"]).not.toBe("Under Development");
    expect(() => publishProgress(s.state, s.lab, ar, h.id, km.orgId)).toThrow(
      /downstream solution/,
    );
  });
});
describe("Phase 3 rule regression coverage", () => {
  it("approved expected outcomes are immutable; revisions start Draft with new references", () => {
    const s = setup(),
      original = s.approve();
    const next = s.evaluation.revise(
      ar,
      original.id,
      {
        expectedResults: "Corrected expected results",
        interpretation: "Rechecked outcome",
        criteria: "Independent reconciliation",
      },
      "rev-request",
    );
    expect(next.id).not.toBe(original.id);
    expect(next.version).toBe(2);
    expect(next.status).toBe("Draft");
    expect(next.verification).toBeNull();
    expect(next.supersedesId).toBe(original.id);
    expect(s.evaluation.case(original.id).expectedResults).toBe(original.expectedResults);
    const dto = s.evaluation.case(original.id);
    dto.expectedResults = "tampered";
    expect(s.evaluation.case(original.id).expectedResults).toBe(original.expectedResults);
  });
  it("Intent-specific cases require association, workflow cases do not", () => {
    const s = setup();
    expect(() =>
      s.evaluation.createCase(ar, { ...s.input, target: "Intent", intentIds: [] }, "bad-intent"),
    ).toThrow(/Intent association/);
    const c = s.evaluation.createCase(
      ar,
      { ...s.input, target: "Workflow", intentIds: [] },
      "workflow",
    );
    expect(c.intentIds).toEqual([]);
  });
  it("requires explicit human review before Draft creation", () => {
    const s = setup();
    expect(() =>
      s.evaluation.createCase(ar, { ...s.input, humanReviewed: false }, "unreviewed"),
    ).toThrow(/human review/);
    expect(s.repository.cases).toEqual([]);
  });
  it("rejects a stale draft after newer validation evidence even when current readiness passes", () => {
    const s = setup();
    s.approve();
    const h = s.draft();
    recordValidation(s.lab, ar, {
      experimentId: s.exp.id,
      revisionId: s.run.id,
      dimension: "Data verification",
      decision: "Accepted",
      comments: "New independent verification",
    });
    expect(() => s.submit(h)).toThrow(/Evidence changed/);
    expect(h.status).toBe("Draft");
    expect(h.downstreamId).toBe("");
  });
  it("denies engineering acceptance if applicable Golden evidence was archived after submission", () => {
    const s = setup(),
      c = s.approve(),
      h = s.draft();
    s.submit(h);
    s.evaluation.archive(ar, c.id);
    expect(() => s.update(h, "Accepted")).toThrow(/evaluation evidence changed/);
    expect(h.status).toBe("Submitted");
  });
  it("denies progress publication without revision assignment and removes access when evidence is revoked", () => {
    const s = setup();
    s.approve();
    const h = s.draft();
    s.submit(h);
    s.update(h, "Accepted");
    expect(() => publishProgress(s.state, s.lab, ar, h.id, er.orgId)).toThrow(/authorized access/);
    assignReview(s.lab, ar, s.exp.id, er.orgId, s.run.id);
    publishProgress(s.state, s.lab, ar, h.id, er.orgId);
    const env = s.lab.environments.find((e) => e.id === s.run.environmentId);
    if (!env) throw new Error("Missing environment");
    env.authorizedOrgIds = [km.orgId];
    expect(() => publishProgress(s.state, s.lab, ar, h.id, er.orgId)).toThrow(/authorized access/);
  });
  it("seeds five Draft pilots and four edge specifications without false Golden approval", () => {
    const s = setup();
    const repo = seedEvaluation(s.lab);
    expect(repo.cases).toHaveLength(9);
    expect(repo.cases.filter((c) => c.target === "Limitation").map((c) => c.question)).toEqual([
      "No overdue invoices",
      "Missing required information",
      "Unavailable environment",
      "Unsupported question",
    ]);
    expect(repo.cases.every((c) => c.status === "Draft" && c.verification === null)).toBe(true);
  });
  it("Both routing requires explicit DevHarmony-first dependency sequencing", () => {
    const s = setup();
    expect(() => s.draft("both", { ...s.hInput, destination: "Both" })).toThrow(/sequencing/);
    const h = s.draft("both", {
      ...s.hInput,
      destination: "Both",
      sequencing: "DevHarmony adds contact data before AI Studio implementation",
    });
    expect(h.package.sequencing).toMatch(/DevHarmony.*before AI Studio/);
  });
});

describe("Phase 3 review corrections", () => {
  it("requires the applicable Business Skill to be authoritative and linked", () => {
    const s = setup();
    s.exp.intentId = "";
    s.exp.skillId = "SKL-MISSING";
    s.approve({ ...s.input, target: "Business Skill", intentIds: [], skillIds: ["SKL-MISSING"] });
    const status = readiness(
      s.domain,
      s.lab,
      s.evaluation,
      s.ai,
      "DEM-P02",
      "TallyPrime",
      "AI Studio",
    );
    expect(status.ready).toBe(false);
    expect(status.blockers.join(" ")).toMatch(/authoritative Business Skill/);
  });
  it("rejects a changed entity association after submission instead of accepting stale package IDs", () => {
    const s = setup();
    s.approve();
    const h = s.draft();
    s.submit(h);
    const d = s.domain.demands.find((d) => d.id === "DEM-P02");
    if (!d) throw new Error("Missing demand");
    const skill = s.ai.search("Business Skills")[0];
    if (!skill) throw new Error("Missing skill");
    d.entityIds.push(skill.id);
    expect(() => s.update(h, "Accepted")).toThrow(/Evidence changed/);
    expect(h.status).toBe("Submitted");
  });
  it("a pending or cancelled second handoff does not revoke an already accepted context", () => {
    const s = setup();
    s.approve();
    const first = s.draft();
    s.submit(first);
    s.update(first, "Accepted");
    const second = s.draft("second-request");
    s.submit(second);
    expect(graduated(s.state, "DEM-P02", "TallyPrime")).toBe(true);
    s.update(second, "Cancelled");
    expect(graduated(s.state, "DEM-P02", "TallyPrime")).toBe(true);
  });
  it("withdraws incompatible published progress after return without revealing unpublished engineering notes", () => {
    const s = setup();
    const mine = s.domain.submissions.find((x) => x.id === "SUB-P2-001");
    if (!mine) throw new Error("Missing contribution");
    mine.demandId = "DEM-P02";
    mine.status = "Linked to Demand";
    mine.connector = "TallyPrime";
    s.approve();
    const h = s.draft();
    s.submit(h);
    s.update(h, "Accepted");
    s.update(h, "In Development");
    publishProgress(s.state, s.lab, ar, h.id, km.orgId);
    expect(partnerContributions(s.lab, s.domain, km).find((c) => c.id === mine.id)?.progress).toBe(
      "In Development",
    );
    s.update(h, "Returned for Clarification");
    expect(
      partnerContributions(s.lab, s.domain, km).find((c) => c.id === mine.id)?.progress,
    ).not.toBe("In Development");
    expect(s.lab.implementationPublications?.at(-1)?.withdrawnAt).toBeTruthy();
    expect(s.lab.implementationPublications).toHaveLength(1);
  });
});

it("AC-37 full handoff accepts QuickBooks for Published INT-008 without downgrading Tally", () => {
  const s = setup();
  const e = s.lab.experiments.find(
    (e) => e.demandId === "DEM-P01" && e.context === "QuickBooks Online",
  );
  const r = e?.runs.at(-1);
  if (!e || !r) throw new Error("Missing QuickBooks pilot");
  for (const dimension of ["Business validation", "Data verification", "Technical validation"])
    recordValidation(s.lab, ar, {
      experimentId: e.id,
      revisionId: r.id,
      dimension,
      decision: "Accepted",
      comments: "Independently reconciled synthetic fixture evidence",
    });
  markValidated(s.lab, ar, "DEM-P01", "QuickBooks Online");
  const c = s.evaluation.createCase(
    ar,
    { ...caseFromRevision(s.domain, s.lab, e.id, r.id), humanReviewed: true },
    "published-intent-case",
  );
  s.evaluation.review(mc, c.id);
  s.evaluation.approve(
    mc,
    c.id,
    true,
    "Independent QuickBooks invoice and partial payment reconciliation",
  );
  const h = s.draft("published-intent-handoff", {
    ...s.hInput,
    demandId: "DEM-P01",
    context: "QuickBooks Online",
  });
  s.submit(h);
  s.update(h, "Accepted");
  expect(h.package.entityIds).toContain("INT-008");
  expect(s.ai.lifecycle("INT-008")).toBe("Published");
  expect(s.ai.coverage("INT-008")["TallyPrime"]).toBe("Published");
  expect(s.ai.coverage("INT-008")["QuickBooks Online"]).toBe("Under Development");
});

describe("Phase 3 final acceptance regressions", () => {
  it("retains exact evidence references in a new Golden Case", () => {
    const s = setup();
    const c = s.evaluation.createCase(ar, s.input, "evidence-references");
    expect(c.sourceEvidence).toEqual(s.run.result.evidence);
    expect(c.sourceEvidence?.length).toBeGreaterThan(0);
  });

  it("rejects a relabelled Workflow case as evidence for Intent graduation", () => {
    const s = setup();
    s.approve({ ...s.input, target: "Workflow", intentIds: [] });
    const h = s.draft();
    expect(() => s.submit(h)).toThrow(/applicable approved Golden Case/);
    expect(s.engineering.requests).toHaveLength(0);
  });

  it("does not use a different linked Business Skill to qualify the experiment", () => {
    const s = setup();
    const skills = s.ai.search("Business Skills");
    const d = s.domain.demands.find((d) => d.id === s.exp.demandId)!;
    d.entityIds.push(skills[0]!.id, skills[1]!.id);
    s.exp.intentId = "";
    s.exp.skillId = skills[0]!.id;
    s.approve({ ...s.input, target: "Business Skill", intentIds: [], skillIds: [skills[1]!.id] });
    expect(() => s.submit(s.draft())).toThrow(/applicable approved Golden Case/);
  });

  it("advances the applicable Intent and leaves incidental entity references unchanged", () => {
    const s = setup();
    const d = s.domain.demands.find((d) => d.id === s.exp.demandId)!;
    const incidental = s.ai.search("Business Skills")[0]!;
    d.entityIds.push(incidental.id);
    const before = s.ai.lifecycle(incidental.id);
    s.approve();
    const h = s.draft();
    s.submit(h);
    s.update(h, "Accepted");
    expect(h.package.entityIds).toContain(incidental.id);
    expect(s.ai.lifecycle(incidental.id)).toBe(before);
    expect(s.ai.lifecycle(s.exp.intentId)).toBe("Under Development");
  });

  it("keeps a returned context active and preserves its archive when the request is cancelled", () => {
    const s = setup();
    s.approve();
    const original = s.draft();
    s.submit(original);
    s.update(original, "Accepted");
    const later = s.draft("new-request");
    s.submit(later);
    s.update(later, "Accepted");
    s.update(later, "Returned for Clarification");
    s.update(later, "Cancelled");
    expect(graduated(s.state, "DEM-P02", "TallyPrime")).toBe(false);
    expect(activeContexts(s.domain, s.lab, s.state)).toContainEqual(
      expect.objectContaining({ demandId: "DEM-P02", context: "TallyPrime" }),
    );
    expect(s.state.handoffs.filter(hasGraduationHistory)).toEqual([original, later]);
    expect(later.history.map((entry) => entry.status)).toContain("Returned for Clarification");
  });

  it("lists a demand without experiments so it can be routed as a specification gap", () => {
    const s = setup();
    const demand = { ...s.domain.demands[0]!, id: "DEM-GAP", connectors: [], entityIds: [] };
    s.domain.demands.push(demand);
    expect(graduationContexts(s.domain, s.lab)).toContainEqual(
      expect.objectContaining({ demandId: demand.id, context: "" }),
    );
    const h = s.draft("specification-gap", {
      ...s.hInput,
      demandId: demand.id,
      context: "New application",
      kind: "Specification Gap",
      destination: "DevHarmony",
    });
    s.submit(h);
    s.update(h, "Accepted");
    expect(h.package.revisionId).toBe("");
    expect(h.status).toBe("Accepted");
    expect(graduated(s.state, demand.id, h.package.context)).toBe(false);
  });

  it("keeps unexecuted edge scenarios in Draft without borrowing a pilot answer revision", () => {
    const s = setup();
    const evaluation = new MockEvaluationService(seedEvaluation(s.lab));
    const edge = evaluation.case("GCASE-EDGE-001");
    expect(edge.revisionId).toBe("");
    expect(() => evaluation.review(ar, edge.id)).toThrow(/exact answer revision/);
    expect(evaluation.approvalStatus(edge.id)).toBe("Draft");
  });
});
