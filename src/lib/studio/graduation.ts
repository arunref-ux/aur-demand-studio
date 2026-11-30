import { id, stamp, type Domain } from "./model";
import {
  applicableRun,
  contextStatus,
  contexts,
  partnerExperiments,
  isMember,
  type Identity,
  type Lab,
} from "./lab";
import { internal, type CaseInput, type EvaluationService, type GoldenCase } from "./evaluation";
import type { AIStudioService } from "./services";
export const destinations = ["AI Studio", "DevHarmony", "Both"] as const;
export type Destination = (typeof destinations)[number];
export const handoffStatuses = [
  "Draft",
  "Ready",
  "Submitted",
  "Accepted",
  "Returned for Clarification",
  "In Development",
  "Released",
  "Cancelled",
] as const;
export type HandoffStatus = (typeof handoffStatuses)[number];
export interface HandoffPackage {
  demandId: string;
  programIds: string[];
  context: string;
  requirement: string;
  outcome: string;
  submissionRefs: { id: string; approvedReference: string }[];
  entityIds: string[];
  experimentId: string;
  revisionId: string;
  validationIds: string[];
  goldenCaseIds: string[];
  goldenReferences: { caseId: string; version: number }[];
  environmentId: string;
  fixtureRef: string;
  supportingFixtures: string[];
  dependencies: string;
  functionality: string;
  limitations: string[];
  destination: Destination;
  sequencing: string;
  kind: "Solution" | "Specification Gap";
}
export interface Handoff {
  id: string;
  operationId: string;
  package: HandoffPackage;
  createdBy: string;
  createdAt: string;
  status: HandoffStatus;
  downstreamId: string;
  submissionError: string;
  history: { status: HandoffStatus; at: string; by: string; notes: string }[];
}
export interface Phase3 {
  version: 1;
  handoffs: Handoff[];
  caseRefs: string[];
}
export interface EngineeringRepository {
  unavailable: boolean;
  requests: { operationId: string; id: string; package: HandoffPackage; status: HandoffStatus }[];
}
export interface HandoffService {
  submit(actor: Identity, handoff: Handoff): { id: string; status: HandoffStatus };
  update(actor: Identity, id: string, status: HandoffStatus): void;
}
export const initialPhase3 = (): Phase3 => ({ version: 1, handoffs: [], caseRefs: [] });
export const initialEngineering = (): EngineeringRepository => ({
  unavailable: false,
  requests: [],
});
export class MockHandoffService implements HandoffService {
  constructor(private repository: EngineeringRepository) {}
  submit(actor: Identity, handoff: Handoff) {
    internal(actor);
    if (this.repository.unavailable)
      throw new Error(
        "Mock engineering handoff service is unavailable. Draft preserved; submission pending retry.",
      );
    const previous = this.repository.requests.find((r) => r.operationId === handoff.operationId);
    if (previous) return { id: previous.id, status: previous.status };
    const request = {
      id: id("ENG"),
      operationId: handoff.operationId,
      package: structuredClone(handoff.package),
      status: "Submitted" as const,
    };
    this.repository.requests.push(request);
    return { id: request.id, status: request.status };
  }
  update(actor: Identity, idValue: string, status: HandoffStatus) {
    internal(actor);
    if (this.repository.unavailable)
      throw new Error(
        "Mock engineering handoff service is unavailable. No downstream update was saved.",
      );
    const r = this.repository.requests.find((r) => r.id === idValue);
    if (!r) throw new Error("Engineering request not found.");
    r.status = status;
  }
}
export function caseFromRevision(
  domain: Domain,
  lab: Lab,
  experimentId: string,
  revisionId: string,
): CaseInput {
  const e = lab.experiments.find((e) => e.id === experimentId);
  const r = e?.runs.find((r) => r.id === revisionId);
  const d = domain.demands.find((d) => d.id === e?.demandId);
  if (!e || !r || !d) throw new Error("Select an existing experiment and exact answer revision.");
  return {
    demandId: d.id,
    experimentId: e.id,
    revisionId: r.id,
    target: e.intentId ? "Intent" : e.skillId ? "Business Skill" : "Workflow",
    intentIds: e.intentId ? [e.intentId] : [],
    utteranceIds: d.entityIds.filter((x) => x.startsWith("UTT")),
    skillIds: [
      ...new Set([
        ...(e.skillId ? [e.skillId] : []),
        ...d.entityIds.filter((x) => x.startsWith("SKL")),
      ]),
    ],
    context: e.context,
    connectorRefs: [...e.connectors],
    environmentId: r.environmentId,
    fixtureId: r.fixtureId,
    fixtureVersion: r.fixtureVersion,
    supportingFixtures: [...r.relatedFixtures],
    referenceDate: r.referenceDate,
    question: e.question,
    parameters: { ...r.parameters },
    sourceEvidence: [...r.result.evidence],
    expectedResults: JSON.stringify(
      {
        columns: r.result.columns,
        rows: r.result.rows,
        figures: r.result.figures,
        supported: r.result.supported,
        simulated: r.result.simulated,
      },
      null,
      2,
    ),
    interpretation: r.result.answer,
    criteria:
      pilotCriteria[d.id] ??
      "Verify expected behaviour against the referenced evidence; refuse unsupported claims.",
    assumptions: [...r.result.assumptions],
    limitations: [...r.result.limitations],
    validationIds: lab.validations
      .filter((v) => v.revisionId === r.id && v.context === e.context)
      .map((v) => v.id),
    datasetIds: [],
    humanReviewed: false,
  };
}
export const pilotCriteria: Record<string, string> = {
  "DEM-P01":
    "Correct overdue invoice references, outstanding balances, total overdue amount, partial payments and reference date.",
  "DEM-P02":
    "Correct prioritization methodology, supporting financial figures, explanation and payment history.",
  "DEM-P03":
    "Correct net profit and cash movement components, reconciled net cash movement, interpretation consistent with fixture evidence.",
  "DEM-P04":
    "Correct potential duplicate groups and supporting invoice references; potential duplicates are not confirmed accounting errors.",
  "DEM-P05":
    "Correct proposed tasks and customer references; simulated outcome only, no external modification.",
};
export function applicableCases(
  evaluation: EvaluationService,
  domain: Domain,
  lab: Lab,
  demandId: string,
  context: string,
): GoldenCase[] {
  const current = applicableRun(lab, demandId, context);
  const d = domain.demands.find((d) => d.id === demandId);
  if (!current || !d) return [];
  const { experiment: e, run: r } = current;
  return evaluation
    .cases()
    .filter(
      (c) =>
        c.status === "Approved / Golden" &&
        !!c.verification &&
        c.demandId === demandId &&
        c.context === context &&
        c.experimentId === e.id &&
        c.revisionId === r.id &&
        c.environmentId === r.environmentId &&
        c.fixtureId === r.fixtureId &&
        c.fixtureVersion === r.fixtureVersion &&
        c.referenceDate === r.referenceDate &&
        c.question === e.question &&
        JSON.stringify(c.parameters) === JSON.stringify(r.parameters) &&
        JSON.stringify(c.supportingFixtures) === JSON.stringify(r.relatedFixtures) &&
        c.connectorRefs.includes(context) &&
        (c.target === "Intent"
          ? !!e.intentId && c.intentIds.includes(e.intentId)
          : c.target === "Business Skill"
            ? !!e.skillId && c.skillIds.includes(e.skillId) && d.entityIds.includes(e.skillId)
            : c.target === "Workflow" &&
              !e.intentId &&
              !e.skillId &&
              d.classification === "New Action or Workflow"),
    );
}
export function readiness(
  domain: Domain,
  lab: Lab,
  evaluation: EvaluationService,
  ai: AIStudioService,
  demandId: string,
  context: string,
  destination: string,
) {
  const d = domain.demands.find((d) => d.id === demandId);
  const s = contextStatus(lab, demandId, context);
  const blockers = [...s.blockers];
  if (!d?.title.trim() || !d.outcome.trim())
    blockers.push("Define the business requirement and expected outcome.");
  if (!s.validated) blockers.push("Current revision must be marked Validated.");
  if (!context.trim()) blockers.push("Define connector or application applicability.");
  if (!destinations.some((x) => x === destination))
    blockers.push("Identify the engineering destination.");
  let approved: GoldenCase[] = [];
  try {
    approved = applicableCases(evaluation, domain, lab, demandId, context);
    if (!approved.length)
      blockers.push("At least one applicable approved Golden Case is required.");
  } catch (e) {
    blockers.push(e instanceof Error ? e.message : "Mock Evaluation unavailable.");
  }
  try {
    const entities = [
      ...ai.search("Intents"),
      ...ai.search("Business Skills"),
      ...ai.search("Utterances"),
      ...ai.search("Topics"),
    ];
    const ids = d?.entityIds ?? [];
    if (
      s.experiment?.intentId &&
      (!ids.includes(s.experiment.intentId) ||
        !entities.some((e) => e.id === s.experiment?.intentId && e.kind === "Intents"))
    )
      blockers.push("Link the applicable authoritative Intent to the Demand.");
    if (
      s.experiment?.skillId &&
      (!ids.includes(s.experiment.skillId) ||
        !entities.some((e) => e.id === s.experiment?.skillId && e.kind === "Business Skills"))
    )
      blockers.push("Link the applicable authoritative Business Skill to the Demand.");
    if (
      !s.experiment?.intentId &&
      !s.experiment?.skillId &&
      d?.classification !== "New Action or Workflow"
    )
      blockers.push("Required Intent or Business Skill association is missing.");
    if (ids.some((x) => !entities.some((e) => e.id === x)))
      blockers.push("An associated AI entity reference is unavailable.");
  } catch (e) {
    blockers.push(e instanceof Error ? e.message : "Mock AI Studio unavailable.");
  }
  return {
    ready: !blockers.length,
    blockers: [...new Set(blockers)],
    revisionId: s.revisionId,
    approved,
    validated: s.validated,
  };
}
export interface HandoffInput {
  demandId: string;
  context: string;
  destination: Destination;
  dependencies: string;
  functionality: string;
  sequencing: string;
  kind: "Solution" | "Specification Gap";
}
export function createHandoff(
  state: Phase3,
  domain: Domain,
  lab: Lab,
  evaluation: EvaluationService,
  ai: AIStudioService,
  actor: Identity,
  input: HandoffInput,
  operationId: string,
) {
  internal(actor);
  const previous = state.handoffs.find((h) => h.operationId === operationId);
  if (previous) return previous;
  if (!operationId) throw new Error("Stable handoff request ID required.");
  const d = domain.demands.find((d) => d.id === input.demandId);
  if (!d || !d.title.trim() || !input.context.trim() || !destinations.includes(input.destination))
    throw new Error("Demand, implementation context and destination required.");
  if (
    input.kind === "Specification Gap" &&
    (input.destination !== "DevHarmony" || !input.functionality.trim())
  )
    throw new Error(
      "Specification gaps require documented missing functionality and DevHarmony routing.",
    );
  const s = readiness(domain, lab, evaluation, ai, d.id, input.context, input.destination);
  // Drafts may be created before readiness; submission re-evaluates every current gate.
  if (input.destination === "Both" && !input.sequencing.trim())
    throw new Error("Define dependency sequencing for a Both handoff.");
  const current = applicableRun(lab, d.id, input.context);
  const p: HandoffPackage = {
    ...input,
    programIds: [...d.programIds],
    requirement: d.title,
    outcome: d.outcome,
    submissionRefs: d.submissionIds.map((x) => ({
      id: x,
      approvedReference: "Internal submission reference",
    })),
    entityIds: [...d.entityIds],
    experimentId: current?.experiment.id ?? "",
    revisionId: current?.run.id ?? "",
    validationIds: lab.validations
      .filter((v) => v.revisionId === current?.run.id && v.context === input.context)
      .map((v) => v.id),
    goldenCaseIds: s.approved.map((c) => c.id),
    goldenReferences: s.approved.map((c) => ({ caseId: c.id, version: c.version })),
    environmentId: current?.run.environmentId ?? "",
    fixtureRef: current ? `${current.run.fixtureId}@${current.run.fixtureVersion}` : "",
    supportingFixtures: current?.run.relatedFixtures ?? [],
    limitations: current?.run.result.limitations ?? [],
  };
  const h: Handoff = {
    id: id("HAND"),
    operationId,
    package: structuredClone(p),
    createdBy: actor.id,
    createdAt: stamp(),
    status: "Draft",
    downstreamId: "",
    submissionError: "",
    history: [],
  };
  state.handoffs.push(h);
  return h;
}
export function submitHandoff(
  state: Phase3,
  domain: Domain,
  lab: Lab,
  evaluation: EvaluationService,
  ai: AIStudioService,
  service: HandoffService,
  actor: Identity,
  handoffId: string,
) {
  internal(actor);
  const h = state.handoffs.find((h) => h.id === handoffId);
  if (!h) throw new Error("Handoff not found.");
  if (h.downstreamId) return h;
  if (!["Draft", "Ready"].includes(h.status))
    throw new Error("Only draft or ready packages can be submitted.");
  const p = h.package;
  if (p.kind === "Solution") {
    const s = readiness(domain, lab, evaluation, ai, p.demandId, p.context, p.destination);
    if (!s.ready) throw new Error("Cannot graduate: " + s.blockers.join(" "));
    assertPackageCurrent(p, domain, lab, evaluation, ai);
  }
  try {
    const result = service.submit(actor, h);
    h.downstreamId = result.id;
    h.status = "Submitted";
    h.submissionError = "";
    h.history.push({
      status: "Submitted",
      at: stamp(),
      by: actor.id,
      notes: "Submitted to mock engineering; acceptance pending.",
    });
  } catch (e) {
    h.submissionError = e instanceof Error ? e.message : "Submission failed; draft preserved.";
  }
  return h;
}

function assertPackageCurrent(
  p: HandoffPackage,
  domain: Domain,
  lab: Lab,
  evaluation: EvaluationService,
  ai: AIStudioService,
) {
  const d = domain.demands.find((d) => d.id === p.demandId);
  const current = applicableRun(lab, p.demandId, p.context);
  const status = readiness(domain, lab, evaluation, ai, p.demandId, p.context, p.destination);
  const validationIds = lab.validations
    .filter((v) => v.revisionId === current?.run.id && v.context === p.context)
    .map((v) => v.id);
  if (
    !d ||
    !current ||
    !status.ready ||
    p.revisionId !== current.run.id ||
    p.experimentId !== current.experiment.id ||
    p.requirement !== d.title ||
    p.outcome !== d.outcome ||
    JSON.stringify(p.entityIds) !== JSON.stringify(d.entityIds) ||
    JSON.stringify(p.programIds) !== JSON.stringify(d.programIds) ||
    JSON.stringify(p.submissionRefs.map((x) => x.id)) !== JSON.stringify(d.submissionIds) ||
    JSON.stringify(p.validationIds) !== JSON.stringify(validationIds) ||
    p.environmentId !== current.run.environmentId ||
    p.fixtureRef !== `${current.run.fixtureId}@${current.run.fixtureVersion}` ||
    JSON.stringify(p.supportingFixtures) !== JSON.stringify(current.run.relatedFixtures) ||
    !p.goldenCaseIds.length ||
    p.goldenReferences.some(
      (ref) => !status.approved.some((c) => c.id === ref.caseId && c.version === ref.version),
    )
  )
    throw new Error(
      "Evidence changed since this draft. Create a new handoff package; the original is preserved.",
    );
}

const transitions: Record<HandoffStatus, HandoffStatus[]> = {
  Draft: ["Ready", "Cancelled"],
  Ready: ["Cancelled"],
  Submitted: ["Accepted", "Returned for Clarification", "Cancelled"],
  Accepted: ["In Development", "Returned for Clarification"],
  "In Development": ["Released", "Returned for Clarification"],
  "Returned for Clarification": ["Cancelled"],
  Released: [],
  Cancelled: [],
};
export function updateHandoff(
  state: Phase3,
  lab: Lab,
  service: HandoffService,
  ai: AIStudioService,
  actor: Identity,
  handoffId: string,
  status: HandoffStatus,
  notes: string,
  domain: Domain,
  evaluation: EvaluationService,
) {
  internal(actor);
  const h = state.handoffs.find((h) => h.id === handoffId);
  if (!h) throw new Error("Handoff not found.");
  if (!transitions[h.status].includes(status))
    throw new Error(`Cannot transition ${h.status} to ${status}.`);
  if (status === "Returned for Clarification" && !notes.trim())
    throw new Error("Clarification reason required.");
  if (!h.downstreamId) {
    if (status === "Ready") {
      const s = readiness(
        domain,
        lab,
        evaluation,
        ai,
        h.package.demandId,
        h.package.context,
        h.package.destination,
      );
      if (h.package.kind === "Solution") {
        if (!s.ready) throw new Error("Readiness gates are incomplete.");
        assertPackageCurrent(h.package, domain, lab, evaluation, ai);
      }
    } else if (status !== "Cancelled")
      throw new Error("Submit the package before simulating engineering updates.");
    h.status = status;
    h.history.push({ status, at: stamp(), by: actor.id, notes });
    return;
  }
  if (status === "Accepted" && h.package.kind === "Solution") {
    const current = readiness(
      domain,
      lab,
      evaluation,
      ai,
      h.package.demandId,
      h.package.context,
      h.package.destination,
    );
    if (
      !current.ready ||
      current.revisionId !== h.package.revisionId ||
      h.package.goldenReferences.some(
        (ref) => !current.approved.some((c) => c.id === ref.caseId && c.version === ref.version),
      )
    )
      throw new Error(
        "Current validation or approved evaluation evidence changed; engineering acceptance denied.",
      );
    assertPackageCurrent(h.package, domain, lab, evaluation, ai);
    if (h.package.destination !== "DevHarmony") {
      const experiment = lab.experiments.find((e) => e.id === h.package.experimentId);
      const targets = new Set([experiment?.intentId, experiment?.skillId].filter(Boolean));
      h.package.entityIds
        .filter((entityId) => targets.has(entityId))
        .forEach((entityId) => ai.beginDevelopment(entityId, h.package.context));
    }
  }
  service.update(actor, h.downstreamId, status);
  h.status = status;
  if (["Returned for Clarification", "Cancelled"].includes(status)) {
    (lab.implementationPublications ?? [])
      .filter((p) => p.handoffId === h.id)
      .forEach((p) => {
        p.withdrawnAt = stamp();
      });
  }
  h.history.push({
    status,
    at: stamp(),
    by: actor.id,
    notes: "Simulated downstream update. " + notes,
  });
}
export function hasGraduationHistory(handoff: Handoff) {
  return (
    handoff.package.kind === "Solution" &&
    handoff.history.some(
      ({ status }) => status === "Accepted" || status === "Returned for Clarification",
    )
  );
}

export function graduated(state: Phase3, demandId: string, context: string) {
  const decision = state.handoffs
    .filter(
      (h) =>
        h.package.kind === "Solution" &&
        h.package.demandId === demandId &&
        h.package.context === context,
    )
    .flatMap((h) => h.history)
    .filter(({ status }) => status === "Accepted" || status === "Returned for Clarification")
    .sort((a, b) => a.at.localeCompare(b.at))
    .at(-1);
  return decision?.status === "Accepted";
}

/** Include demands awaiting an experiment so specification gaps can be routed directly. */
export function graduationContexts(domain: Domain, lab: Lab) {
  const list = contexts(domain, lab);
  const covered = new Set(list.map((c) => c.demandId));
  return [
    ...list,
    ...domain.demands
      .filter((d) => !covered.has(d.id) && !["Archived", "Rejected"].includes(d.status))
      .flatMap((d) =>
        (d.connectors.length ? d.connectors : [""]).map((context) => ({
          demandId: d.id,
          title: d.title,
          programIds: d.programIds,
          context,
        })),
      ),
  ];
}
export function activeContexts(domain: Domain, lab: Lab, state: Phase3) {
  return contexts(domain, lab).filter((c) => !graduated(state, c.demandId, c.context));
}
export function publishProgress(
  state: Phase3,
  lab: Lab,
  actor: Identity,
  handoffId: string,
  orgId: string,
) {
  internal(actor);
  const h = state.handoffs.find((h) => h.id === handoffId);
  if (
    !h ||
    h.package.kind !== "Solution" ||
    !["Accepted", "In Development", "Released", "Returned for Clarification"].includes(h.status)
  )
    throw new Error("An applicable downstream solution status is required.");
  if (!h.package.programIds.some((p) => isMember(lab, orgId, p)))
    throw new Error("Organization is not a member of an applicable program.");
  const actorView: Identity = {
    id: "progress-recipient",
    name: "",
    orgId,
    kind: "partner",
    roles: [],
    title: "",
  };
  if (
    !partnerExperiments(lab, actorView).some(
      (e) => e.id === h.package.experimentId && e.runs.some((r) => r.id === h.package.revisionId),
    )
  )
    throw new Error("Partner lacks authorized access to this revision and evidence.");
  const status =
    h.status === "Released"
      ? "Available in Aura"
      : h.status === "In Development"
        ? "In Development"
        : h.status === "Returned for Clarification"
          ? "Being Refined"
          : "Accepted";
  lab.implementationPublications ??= [];
  lab.implementationPublications.push({
    handoffId: h.id,
    demandId: h.package.demandId,
    context: h.package.context,
    revisionId: h.package.revisionId,
    orgId,
    status,
    at: stamp(),
    simulated: true,
  });
}
export function phase3Metrics(
  domain: Domain,
  lab: Lab,
  state: Phase3,
  evaluation: EvaluationService,
  ai: AIStudioService,
) {
  let draft: number | null = null,
    approved: number | null = null;
  let error = "";
  try {
    const cases = evaluation.cases();
    draft = cases.filter((c) => c.status === "Draft").length;
    approved = cases.filter((c) => c.status === "Approved / Golden").length;
  } catch (e) {
    error = e instanceof Error ? e.message : "Evaluation unavailable.";
  }
  const all = contexts(domain, lab);
  return {
    draft,
    approved,
    error,
    ready: all.filter(
      (c) =>
        readiness(domain, lab, evaluation, ai, c.demandId, c.context, "AI Studio").ready &&
        !graduated(state, c.demandId, c.context),
    ).length,
    outstanding: state.handoffs.filter((h) => ["Draft", "Ready", "Submitted"].includes(h.status))
      .length,
    graduated: all.filter((c) => graduated(state, c.demandId, c.context)).length,
    returned: state.handoffs.filter((h) => h.status === "Returned for Clarification").length,
    released: state.handoffs.filter((h) => h.package.kind === "Solution" && h.status === "Released")
      .length,
  };
}
