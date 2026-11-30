import { describe, expect, it } from "vitest";
import { seed } from "@/lib/studio/seed";
import { consolidate } from "@/lib/studio/model";
import {
  MockExperimentationService,
  assignReview,
  contextStatus,
  identity,
  markValidated,
  partnerContributions,
  partnerExperiments,
  publishReview,
  recordValidation,
  seedLab,
  withPhase2Domain,
} from "@/lib/studio/lab";

function setup() {
  const domain = withPhase2Domain(seed().domain);
  const lab = seedLab(domain);
  return { domain, lab, svc: new MockExperimentationService(lab, domain) };
}
const ar = identity("USR-AR");
const km = identity("PTN-KM");
const er = identity("PTN-ER");

describe("Correction 1 · partner review sharing and privacy", () => {
  it("keeps a partner's private exploration away from other organizations", () => {
    const { lab, svc } = setup();
    const out = svc.explore(km, {
      programId: "PRG-001",
      environmentId: "TALLY-IN-01",
      question: "Which overdue customer invoices does Client Sharma Traders have?",
    });
    if ("unsupported" in out) throw new Error("expected answer");
    expect(out.experiment.visibility).toBe("Partner Private");
    expect(partnerExperiments(lab, km).map((e) => e.id)).toContain(out.experiment.id);
    expect(() => assignReview(lab, ar, out.experiment.id, "ORG-MER")).toThrow(/Publish/);
    expect(partnerExperiments(lab, er).map((e) => e.id)).not.toContain(out.experiment.id);
  });
  it("shares only a curated representation once explicitly published", () => {
    const { lab, svc } = setup();
    const original = "Which overdue invoices does Client Sharma Traders have?";
    const out = svc.explore(km, {
      programId: "PRG-001",
      environmentId: "TALLY-IN-01",
      question: original,
    });
    if ("unsupported" in out) throw new Error("expected answer");
    const id = out.experiment.id;
    expect(() => publishReview(lab, ar, id, "")).toThrow(/curated question/);
    expect(() => publishReview(lab, ar, id, original)).toThrow(/original private wording/);
    expect(() => publishReview(lab, km, id, "x")).toThrow(/Aurumi personnel/);
    publishReview(lab, ar, id, "Which customer invoices are overdue?");
    assignReview(lab, ar, id, "ORG-MER");
    const shared = partnerExperiments(lab, er).find((e) => e.id === id)!;
    expect(shared.question).toBe("Which customer invoices are overdue?");
    expect(JSON.stringify(shared)).not.toContain("Sharma");
    expect(JSON.stringify(shared)).not.toContain("Kavya");
    expect(partnerExperiments(lab, km).find((e) => e.id === id)!.question).toBe(original);
  });
  it("denies assignment without access to the test evidence", () => {
    const { lab, svc } = setup();
    const e = svc.create(ar, {
      demandId: "DEM-P03",
      environmentId: "QB-US-02",
      methodId: "MTH-CASH-RECON-1",
      question: "Why am I short of cash despite making a profit?",
    });
    svc.run(e.id, ar);
    publishReview(lab, ar, e.id);
    expect(() => assignReview(lab, ar, e.id, "ORG-NSA")).toThrow(/test environments/);
    assignReview(lab, ar, e.id, "ORG-MER");
    expect(partnerExperiments(lab, er).map((x) => x.id)).toContain(e.id);
  });
  it("never exposes another partner's feedback through a shared review", () => {
    const { lab } = setup();
    const p2 = lab.experiments.find((e) => e.demandId === "DEM-P02" && e.context === "TallyPrime")!;
    assignReview(lab, ar, p2.id, "ORG-MER");
    const view = partnerExperiments(lab, er).find((e) => e.id === p2.id)!;
    expect(view.feedback).toHaveLength(0);
    expect(view.businessValidation).toHaveLength(0);
  });
});

describe("Correction 2 · source environment and connector integrity", () => {
  it("rejects unavailable or unauthorized supporting sources on reruns", () => {
    const { lab, svc } = setup();
    const exp = lab.experiments.find((e) => e.demandId === "DEM-P05")!;
    lab.environments.find((e) => e.id === "TALLY-IN-01")!.status = "Unavailable";
    expect(() => svc.run(exp.id, ar)).toThrow(/Source environment denied/);
    expect(() =>
      svc.create(km, {
        demandId: "DEM-P05",
        environmentId: "AURUMI-TASKS-SIM",
        methodId: "MTH-TASK-SIM-1",
        question: "Tasks",
        parameters: { sourceEnvironmentId: "QB-US-02" },
      }),
    ).toThrow(/not authorized/);
  });
  it("requires a new experiment when the source connector changes", () => {
    const { lab, svc } = setup();
    const exp = lab.experiments.find((e) => e.demandId === "DEM-P05")!;
    const runs = exp.runs.length;
    expect(() => svc.run(exp.id, ar, { parameters: { sourceEnvironmentId: "QB-US-01" } })).toThrow(
      /new experiment/,
    );
    expect(exp.runs).toHaveLength(runs);
    const next = svc.create(ar, {
      demandId: "DEM-P05",
      environmentId: "AURUMI-TASKS-SIM",
      methodId: "MTH-TASK-SIM-1",
      question: exp.question,
      parameters: { sourceEnvironmentId: "QB-US-01" },
    });
    const run = svc.run(next.id, ar);
    expect(next.id).not.toBe(exp.id);
    expect(next.demandId).toBe(exp.demandId);
    expect(next.intentId).toBe(exp.intentId);
    expect(next.context).toBe("QuickBooks Online");
    expect(run.relatedFixtures[0]).toMatch(/^FX-QB-US-01@/);
    expect(exp.context).toBe("TallyPrime");
  });
  it("denies data methods in environments without accounting records", () => {
    const { svc } = setup();
    expect(() =>
      svc.create(ar, {
        demandId: "DEM-P01",
        environmentId: "AURUMI-TASKS-SIM",
        methodId: "MTH-AR-OVERDUE-1",
        question: "Overdue?",
      }),
    ).toThrow(/accounting records/);
  });
});

describe("Correction 3 · validation status integrity", () => {
  it("a later Changes Requested removes current Validated status until revalidated", () => {
    const { lab } = setup();
    const exp = lab.experiments.find(
      (e) => e.demandId === "DEM-P02" && e.context === "TallyPrime",
    )!;
    const rev = exp.runs[1]!.id;
    expect(contextStatus(lab, "DEM-P02", "TallyPrime").validated).toBe(true);
    recordValidation(lab, km, {
      experimentId: exp.id,
      revisionId: rev,
      dimension: "Business validation",
      decision: "Changes Requested",
      comments: "Late-paying customer missing.",
    });
    const s = contextStatus(lab, "DEM-P02", "TallyPrime");
    expect(s.validated).toBe(false);
    expect(s.previousMark?.revisionId).toBe(rev);
    expect(lab.validations.some((v) => v.revisionId === rev && v.decision === "Accepted")).toBe(
      true,
    );
    expect(() => markValidated(lab, ar, "DEM-P02", "TallyPrime")).toThrow(/Cannot mark/);
    recordValidation(lab, km, {
      experimentId: exp.id,
      revisionId: rev,
      dimension: "Business validation",
      decision: "Accepted",
      comments: "Resolved.",
    });
    markValidated(lab, ar, "DEM-P02", "TallyPrime");
    expect(contextStatus(lab, "DEM-P02", "TallyPrime").validated).toBe(true);
  });
});

describe("Correction 4 · partner progress confidentiality", () => {
  it("another partner's private review activity does not change my progress", () => {
    const { lab, domain, svc } = setup();
    const mine = domain.submissions.find((s) => s.id === "SUB-P2-001")!;
    mine.demandId = "DEM-P01";
    mine.status = "Consolidated";
    const before = partnerContributions(lab, domain, km).find((c) => c.id === mine.id)!.progress;
    const out = svc.explore(er, {
      programId: "PRG-001",
      environmentId: "TALLY-IN-01",
      question: "Which customer invoices are overdue for my client?",
    });
    if ("unsupported" in out) throw new Error("expected answer");
    recordValidation(lab, er, {
      experimentId: out.experiment.id,
      revisionId: out.run.id,
      dimension: "Business validation",
      decision: "Changes Requested",
      comments: "Meridian confidential",
    });
    const after = partnerContributions(lab, domain, km).find((c) => c.id === mine.id)!;
    expect(after.progress).toBe(before);
    expect(JSON.stringify(partnerExperiments(lab, km))).not.toContain("Meridian confidential");
  });
  it("progress ignores other organizations' business decisions on shared contexts", () => {
    const { lab, domain } = setup();
    const p1 = lab.experiments.find((e) => e.demandId === "DEM-P01" && e.context === "TallyPrime")!;
    const subs = domain.submissions.filter((s) => s.demandId === "DEM-P01");
    if (!subs.length) return;
    assignReview(lab, ar, p1.id, "ORG-MER");
    recordValidation(lab, er, {
      experimentId: p1.id,
      revisionId: p1.runs[0]!.id,
      dimension: "Business validation",
      decision: "Changes Requested",
      comments: "Meridian private objection",
    });
    const view = partnerExperiments(lab, km).find((e) => e.id === p1.id)!;
    expect(JSON.stringify(view)).not.toContain("Meridian private objection");
  });
});

describe("Correction 5 · experimental method compatibility", () => {
  it("rejects methods unrelated to the demand on create and rerun", () => {
    const { lab, svc } = setup();
    expect(() =>
      svc.create(ar, {
        demandId: "DEM-P01",
        environmentId: "TALLY-IN-01",
        methodId: "MTH-CASH-RECON-1",
        question: "Which customer invoices are overdue?",
      }),
    ).toThrow(/Unsupported/);
    const exp = lab.experiments.find((e) => e.demandId === "DEM-P01")!;
    const runs = exp.runs.length;
    expect(() => svc.run(exp.id, ar, { methodId: "MTH-DUP-SUP-1" })).toThrow(/Unsupported/);
    expect(exp.runs).toHaveLength(runs);
  });
  it("returns an explicit unsupported state when a demand has no method", () => {
    const { lab, domain } = setup();
    const merged = consolidate(domain, ["SUB-P2-001", "SUB-P2-002"], "Show partial payments");
    const other = merged.demands.find((d) => !domain.demands.some((x) => x.id === d.id))!;
    const svc = new MockExperimentationService(lab, merged);
    expect(() =>
      svc.create(ar, {
        demandId: other.id,
        environmentId: "TALLY-IN-01",
        methodId: "MTH-AR-OVERDUE-1",
        question: "q",
      }),
    ).toThrow(/Unsupported: no approved experimental method/);
  });
});
