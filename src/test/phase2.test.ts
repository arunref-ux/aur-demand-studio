import { describe, expect, it } from "vitest";
import { seed } from "@/lib/studio/seed";
import { consolidate } from "@/lib/studio/model";
import { fixtures, cashReconciliation, overdueInvoices } from "@/lib/studio/fixtures";
import {
  MockExperimentationService,
  addFeedback,
  contextStatus,
  identity,
  markValidated,
  partnerCatalogue,
  partnerContributions,
  partnerExperiments,
  partnerSubmit,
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

describe("Phase 2 acceptance scenarios", () => {
  it("AC-13 registered environment is used and its fixture version retained", () => {
    const { lab, svc } = setup();
    lab.environments.push({ ...lab.environments[0]!, id: "TALLY-IN-03", name: "Registered" });
    const e = svc.create(ar, {
      demandId: "DEM-P01",
      environmentId: "TALLY-IN-03",
      methodId: "MTH-AR-OVERDUE-1",
      question: "Which customer invoices are overdue?",
    });
    const run = svc.run(e.id, ar);
    expect(e.environmentId).toBe("TALLY-IN-03");
    expect(run.fixtureId).toBe("FX-TALLY-IN-01");
    expect(run.fixtureVersion).toBe("1.0.0");
  });
  it("AC-14 denies unavailable and unauthorized environments", () => {
    const { lab, svc } = setup();
    lab.environments.find((e) => e.id === "TALLY-IN-02")!.status = "Unavailable";
    const input = { demandId: "DEM-P01", methodId: "MTH-AR-OVERDUE-1", question: "Overdue?" };
    expect(() => svc.create(ar, { ...input, environmentId: "TALLY-IN-02" })).toThrow(/Unavailable/);
    expect(() => svc.create(km, { ...input, environmentId: "QB-US-02" })).toThrow(/not authorized/);
    const before = lab.experiments.length;
    expect(lab.experiments).toHaveLength(before);
  });
  it("AC-15 runs the five pilot demands with evidence", () => {
    const { svc } = setup();
    const cases = [
      ["DEM-P01", "TALLY-IN-01", "MTH-AR-OVERDUE-1"],
      ["DEM-P01", "QB-US-01", "MTH-AR-OVERDUE-1"],
      ["DEM-P02", "QB-US-01", "MTH-COLL-AGE-2"],
      ["DEM-P03", "QB-US-02", "MTH-CASH-RECON-1"],
      ["DEM-P04", "TALLY-IN-01", "MTH-DUP-SUP-1"],
      ["DEM-P05", "AURUMI-TASKS-SIM", "MTH-TASK-SIM-1"],
    ] as const;
    cases.forEach(([demandId, environmentId, methodId]) => {
      const e = svc.create(ar, {
        demandId,
        environmentId,
        methodId,
        question: "q",
        parameters: { sourceEnvironmentId: "QB-US-01" },
      });
      const run = svc.run(e.id, ar);
      expect(run.status).toBe("Completed");
      expect(run.result.evidence.length).toBeGreaterThan(0);
      expect(run.result.rows.length).toBeGreaterThan(0);
    });
  });
  it("overdue invoices and cash reconciliation are internally consistent", () => {
    const fx = fixtures["FX-QB-US-01"]!;
    const overdue = overdueInvoices(fx);
    expect(overdue.reduce((s, r) => s + r.outstanding, 0)).toBe(59300);
    const r = cashReconciliation(fx);
    expect(r.netProfit).toBe(28400);
    expect(r.lines.reduce((s, l) => s + l.amount, 0)).toBe(r.netCashMovement);
    expect(r.closingCash).toBe(r.openingCash + r.netCashMovement);
    expect(r.netCashMovement).toBeLessThan(0);
  });
  it("AC-16 keeps both revisions and their feedback after a revision", () => {
    const { lab } = setup();
    const exp = lab.experiments.find(
      (e) => e.demandId === "DEM-P02" && e.context === "TallyPrime",
    )!;
    expect(exp.runs.map((r) => r.methodId)).toEqual(["MTH-COLL-BAL-1", "MTH-COLL-AGE-2"]);
    expect(exp.runs[0]!.result.rows[0]![1]).not.toBe(exp.runs[1]!.result.rows[0]![1]);
    expect(lab.feedback.filter((f) => f.revisionId === exp.runs[0]!.id)).toHaveLength(1);
  });
  it("AC-17 partner submission is private, raw and creates no intent", () => {
    const { lab, domain } = setup();
    const before = domain.submissions.length;
    const sub = partnerSubmit(lab, domain, km, {
      text: "Which suppliers are we paying late?",
      kind: "Question",
      programId: "PRG-001",
      suggestedPriority: "High",
      context: "",
    });
    expect(domain.submissions).toHaveLength(before + 1);
    expect(sub.visibility).toBe("Partner Private");
    expect(sub.status).toBe("New");
    expect(sub.demandId).toBe("");
    expect(sub.question).toBe("Which suppliers are we paying late?");
  });
  it("AC-18 consolidation keeps each partner unaware of the other", () => {
    const { lab, domain } = setup();
    const merged = consolidate(domain, ["SUB-P2-001", "SUB-P2-002"], "Show partial payments");
    const nsa = partnerContributions(lab, merged, km).map((c) => c.id);
    const mer = partnerContributions(lab, merged, er).map((c) => c.id);
    expect(nsa).toContain("SUB-P2-001");
    expect(nsa).not.toContain("SUB-P2-002");
    expect(mer).toContain("SUB-P2-002");
    expect(mer).not.toContain("SUB-P2-001");
  });
  it("AC-19 only published catalogue items reach authorized participants", () => {
    const { lab } = setup();
    expect(partnerCatalogue(lab, km).map((c) => c.id)).not.toContain("CAT-004");
    lab.catalogue.find((c) => c.id === "CAT-004")!.status = "Published";
    expect(partnerCatalogue(lab, km).map((c) => c.id)).toContain("CAT-004");
    lab.memberships = lab.memberships.filter((m) => m.orgId !== "ORG-MER");
    expect(partnerCatalogue(lab, er)).toHaveLength(0);
    expect(Object.keys(partnerCatalogue(lab, km)[0]!)).not.toContain("methodId");
  });
  it("AC-20 partner business validation leaves data and technical unchanged", () => {
    const { lab } = setup();
    const exp = lab.experiments.find(
      (e) => e.demandId === "DEM-P01" && e.context === "TallyPrime",
    )!;
    recordValidation(lab, km, {
      experimentId: exp.id,
      revisionId: exp.runs[0]!.id,
      dimension: "Business validation",
      decision: "Accepted",
      comments: "Useful.",
    });
    const s = contextStatus(lab, "DEM-P01", "TallyPrime");
    expect(s.states.map((x) => x.state)).toEqual(["Accepted", "Pending", "Pending"]);
    expect(() =>
      recordValidation(lab, km, {
        experimentId: exp.id,
        revisionId: exp.runs[0]!.id,
        dimension: "Data verification",
        decision: "Accepted",
        comments: "",
      }),
    ).toThrow(/Aurumi personnel/);
  });
  it("AC-21 a new revision does not inherit prior approval", () => {
    const { lab, domain } = setup();
    expect(contextStatus(lab, "DEM-P02", "TallyPrime").validated).toBe(true);
    const exp = lab.experiments.find(
      (e) => e.demandId === "DEM-P02" && e.context === "TallyPrime",
    )!;
    new MockExperimentationService(lab, domain, () => "2027-01-01T00:00:00Z").run(exp.id, ar, {
      methodId: "MTH-COLL-BAL-1",
    });
    const s = contextStatus(lab, "DEM-P02", "TallyPrime");
    expect(s.validated).toBe(false);
    expect(s.states.every((x) => x.state === "Pending")).toBe(true);
    expect(s.previousMark?.revisionId).toBe(exp.runs[1]!.id);
  });
  it("AC-22 Tally validated while QuickBooks requires changes", () => {
    const { lab } = setup();
    expect(contextStatus(lab, "DEM-P02", "TallyPrime").validated).toBe(true);
    const qb = contextStatus(lab, "DEM-P02", "QuickBooks Online");
    expect(qb.validated).toBe(false);
    expect(qb.states.map((x) => x.state)).toEqual(["Changes Requested", "Pending", "Pending"]);
  });
  it("AC-23 completing all dimensions makes the context Validated", () => {
    const { lab } = setup();
    const exp = lab.experiments.find((e) => e.demandId === "DEM-P03")!;
    const base = { experimentId: exp.id, revisionId: exp.runs[0]!.id, comments: "ok" };
    recordValidation(lab, km, { ...base, dimension: "Business validation", decision: "Accepted" });
    recordValidation(lab, ar, { ...base, dimension: "Data verification", decision: "Accepted" });
    recordValidation(lab, ar, {
      ...base,
      dimension: "Technical validation",
      decision: "Not Applicable",
      justification: "Reuses validated Tally ledger access.",
    });
    markValidated(lab, ar, "DEM-P03", "TallyPrime");
    expect(contextStatus(lab, "DEM-P03", "TallyPrime").validated).toBe(true);
  });
  it("AC-24 an incomplete context cannot be marked Validated", () => {
    const { lab } = setup();
    expect(() => markValidated(lab, ar, "DEM-P02", "QuickBooks Online")).toThrow(/Cannot mark/);
    expect(() => markValidated(lab, km, "DEM-P03", "TallyPrime")).toThrow(/Aurumi personnel/);
  });
  it("AC-25 partner progress shows only partner-facing fields", () => {
    const { lab, domain } = setup();
    const list = partnerContributions(lab, domain, km);
    expect(list.length).toBeGreaterThan(0);
    list.forEach((c) => {
      expect(Object.keys(c)).not.toContain("owner");
      expect(Object.keys(c)).not.toContain("priority");
      expect(Object.keys(c)).not.toContain("demandId");
    });
    const exps = partnerExperiments(lab, km);
    expect(exps.every((e) => !("internalNotes" in e))).toBe(true);
    expect(exps.some((e) => e.context === "QuickBooks Online")).toBe(false);
  });
  it("AC-26 simulated follow-up tasks modify nothing external", () => {
    const { lab } = setup();
    const exp = lab.experiments.find((e) => e.demandId === "DEM-P05")!;
    expect(exp.runs[0]!.result.simulated).toBe(true);
    expect(exp.runs[0]!.result.answer).toMatch(/SIMULATED/);
    expect(exp.runs[0]!.result.rows.every((r) => r[5] === "Simulated · not created")).toBe(true);
  });
  it("AC-27 unsupported question returns an honest limitation", () => {
    const { lab, svc } = setup();
    const before = lab.experiments.length;
    const out = svc.explore(km, {
      programId: "PRG-001",
      environmentId: "TALLY-IN-01",
      question: "What will the weather be next week?",
    });
    expect("unsupported" in out).toBe(true);
    expect(lab.experiments).toHaveLength(before);
  });
  it("feedback must reference an exact revision and partners stay in their organization", () => {
    const { lab } = setup();
    const qb = lab.experiments.find((e) => e.context === "QuickBooks Online")!;
    expect(() =>
      addFeedback(lab, km, {
        experimentId: qb.id,
        revisionId: qb.runs[0]!.id,
        type: "Incorrect",
        comments: "",
      }),
    ).toThrow(/not assigned/);
    expect(() =>
      addFeedback(lab, ar, {
        experimentId: qb.id,
        revisionId: "missing",
        type: "Incorrect",
        comments: "",
      }),
    ).toThrow(/existing answer revision/);
  });
});
