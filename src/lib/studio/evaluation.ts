import { id, stamp } from "./model";
import { permits, type Identity, type Lab } from "./lab";

export const caseStatuses = [
  "Draft",
  "Under Review",
  "Approved / Golden",
  "Superseded",
  "Archived",
] as const;
export interface GoldenDataset {
  id: string;
  name: string;
  description: string;
  objective: string;
  domain: string;
  version: string;
  status: string;
  caseIds: string[];
  operationId?: string;
}
export interface CaseInput {
  demandId: string;
  experimentId: string;
  revisionId: string;
  target: "Intent" | "Business Skill" | "Workflow" | "Limitation";
  intentIds: string[];
  utteranceIds: string[];
  skillIds: string[];
  context: string;
  connectorRefs: string[];
  environmentId: string;
  fixtureId: string;
  fixtureVersion: string;
  supportingFixtures: string[];
  referenceDate: string;
  question: string;
  parameters: Record<string, string>;
  sourceEvidence?: string[];
  expectedResults: string;
  interpretation: string;
  criteria: string;
  assumptions: string[];
  limitations: string[];
  validationIds: string[];
  datasetIds: string[];
  humanReviewed: boolean;
}
export interface GoldenCase extends CaseInput {
  id: string;
  operationId: string;
  version: number;
  supersedesId: string;
  status: (typeof caseStatuses)[number];
  createdBy: string;
  createdAt: string;
  verification: { by: string; at: string; evidence: string } | null;
}
export interface EvaluationRepository {
  version: 1;
  unavailable: boolean;
  datasets: GoldenDataset[];
  cases: GoldenCase[];
}
export interface EvaluationService {
  readonly phase: 3;
  datasets(query?: string): GoldenDataset[];
  dataset(id: string): GoldenDataset;
  createDataset(
    actor: Identity,
    input: { name: string; description: string; objective: string },
    operationId: string,
  ): GoldenDataset;
  cases(query?: string): GoldenCase[];
  case(id: string): GoldenCase;
  createCase(actor: Identity, input: CaseInput, operationId: string): GoldenCase;
  associate(actor: Identity, caseId: string, datasetIds: string[]): void;
  approvalStatus(caseId: string): string;
  coverage(
    demandId: string,
    context: string,
  ): { caseId: string; revisionId: string; status: string; datasetIds: string[] }[];
  review(actor: Identity, caseId: string): void;
  approve(actor: Identity, caseId: string, independentlyVerified: boolean, evidence: string): void;
  revise(
    actor: Identity,
    caseId: string,
    changes: Pick<CaseInput, "expectedResults" | "interpretation" | "criteria">,
    operationId: string,
  ): GoldenCase;
  archive(actor: Identity, caseId: string): void;
}
export function internal(actor: Identity) {
  if (actor.kind !== "internal" || !permits(actor, "context.validate"))
    throw new Error(
      "Only authorized Aurumi personnel can perform this mock engineering operation.",
    );
}
export function seedEvaluation(lab?: Lab): EvaluationRepository {
  const names = [
    "Core Accounting",
    "Receivables",
    "Cash Flow",
    "Accounting Integrity",
    "Cross-App Actions",
  ];
  return {
    version: 1,
    unavailable: false,
    cases: lab ? seedEvaluationCases(lab) : [],
    datasets: names.map((name, i) => ({
      id: `GDS-00${i + 1}`,
      name: `Financial Intelligence — ${name}`,
      description: `Synthetic ${name.toLowerCase()} reference cases`,
      objective: `Verify ${name.toLowerCase()} behaviour across applicable components and connectors`,
      domain: "Financial Intelligence",
      version: "1.0.0",
      status: "Draft",
      caseIds: [],
    })),
  };
}

function seedEvaluationCases(lab: Lab): GoldenCase[] {
  const cases: GoldenCase[] = [];
  for (const demandId of ["DEM-P01", "DEM-P02", "DEM-P03", "DEM-P04", "DEM-P05"]) {
    const e = lab.experiments.find(
      (e) => e.demandId === demandId && e.visibility !== "Partner Private",
    );
    const r = e?.runs.at(-1);
    if (!e || !r) continue;
    cases.push({
      id: `GCASE-DEMO-${demandId}`,
      operationId: `seed-${demandId}`,
      version: 1,
      supersedesId: "",
      status: "Draft",
      createdBy: "USR-AR",
      createdAt: "2026-11-30T09:00:00Z",
      verification: null,
      demandId,
      experimentId: e.id,
      revisionId: r.id,
      target: e.intentId ? "Intent" : "Workflow",
      intentIds: e.intentId ? [e.intentId] : [],
      utteranceIds: [],
      skillIds: e.skillId ? [e.skillId] : [],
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
        "Independently reconcile every expected figure and reference against the fixture; experimental answers are not ground truth.",
      assumptions: [...r.result.assumptions],
      limitations: [...r.result.limitations],
      validationIds: lab.validations.filter((v) => v.revisionId === r.id).map((v) => v.id),
      datasetIds: [],
      humanReviewed: false,
    });
  }
  const base = cases.find((c) => c.demandId === "DEM-P01");
  if (base)
    [
      [
        "No overdue invoices",
        "No overdue invoices returned; total overdue is zero when all selected invoices are settled.",
        "Restrict to fully paid invoices; no open balances.",
      ],
      [
        "Missing required information",
        "A clear missing-information limitation; no fabricated figures.",
        "Required due dates or outstanding balances absent.",
      ],
      [
        "Unavailable environment",
        "Execution refused; no answer or external modification.",
        "The test environment is unavailable.",
      ],
      [
        "Unsupported question",
        "Unsupported question limitation; no invented business answer.",
        "Question falls outside approved accounting methods.",
      ],
    ].forEach(([question, expectedResults, assumption], i) => {
      if (!question || !expectedResults || !assumption) return;
      cases.push({
        ...structuredClone(base),
        id: `GCASE-EDGE-00${i + 1}`,
        operationId: `seed-edge-${i + 1}`,
        target: "Limitation",
        experimentId: "",
        revisionId: "",
        sourceEvidence: [],
        question,
        expectedResults,
        interpretation: expectedResults,
        parameters: { scenario: question },
        assumptions: [assumption],
        criteria:
          "Verify the stated limitation or empty result under this scenario before approval.",
        validationIds: [],
        limitations: [
          "Draft scenario specification; not an executed or verified answer revision. Cannot satisfy normal solution graduation.",
        ],
      });
    });
  return cases;
}

export class MockEvaluationService implements EvaluationService {
  readonly phase = 3 as const;
  constructor(
    private repository: EvaluationRepository,
    private clock = stamp,
  ) {}
  private check() {
    if (this.repository.unavailable)
      throw new Error(
        "Mock AI Studio Evaluation is unavailable. No evaluation changes were saved; retry when restored.",
      );
  }
  datasets(query = "") {
    this.check();
    return structuredClone(
      this.repository.datasets.filter((d) => d.name.toLowerCase().includes(query.toLowerCase())),
    );
  }
  dataset(idValue: string) {
    this.check();
    const d = this.repository.datasets.find((d) => d.id === idValue);
    if (!d) throw new Error("Dataset not found.");
    return structuredClone(d);
  }
  createDataset(
    actor: Identity,
    input: { name: string; description: string; objective: string },
    operationId: string,
  ) {
    internal(actor);
    this.check();
    if (!operationId || !input.name.trim() || !input.objective.trim())
      throw new Error("Dataset name, objective and request ID are required.");
    const previous = this.repository.datasets.find((d) => d.operationId === operationId);
    if (previous) return structuredClone(previous);
    const d: GoldenDataset = {
      ...input,
      id: id("GDS"),
      operationId,
      domain: "Financial Intelligence",
      version: "1.0.0",
      status: "Draft",
      caseIds: [],
    };
    this.repository.datasets.push(d);
    return structuredClone(d);
  }
  cases(query = "") {
    this.check();
    return structuredClone(
      this.repository.cases.filter((c) =>
        `${c.id} ${c.demandId} ${c.question}`.toLowerCase().includes(query.toLowerCase()),
      ),
    );
  }
  case(idValue: string) {
    this.check();
    const c = this.repository.cases.find((c) => c.id === idValue);
    if (!c) throw new Error("Golden Case not found.");
    return structuredClone(c);
  }
  createCase(actor: Identity, input: CaseInput, operationId: string) {
    internal(actor);
    this.check();
    if (!operationId) throw new Error("A stable creation request ID is required.");
    const previous = this.repository.cases.find((c) => c.operationId === operationId);
    if (previous) return structuredClone(previous);
    if (
      !input.humanReviewed ||
      !input.expectedResults.trim() ||
      !input.interpretation.trim() ||
      !input.criteria.trim()
    )
      throw new Error(
        "Explicit human review of expected outcomes, interpretation and evaluation criteria is required.",
      );
    if (input.target === "Intent" && !input.intentIds.length)
      throw new Error("Intent-specific cases require an Intent association.");
    if (input.target === "Business Skill" && !input.skillIds.length)
      throw new Error("Business Skill cases require a Business Skill association.");
    if (
      !input.demandId ||
      !input.experimentId ||
      !input.revisionId ||
      !input.context ||
      !input.fixtureId ||
      !input.fixtureVersion ||
      !input.environmentId ||
      !input.referenceDate ||
      !input.question.trim()
    )
      throw new Error("Exact source, context, input and fixture references are required.");
    input.datasetIds.forEach((x) => this.dataset(x));
    const c: GoldenCase = {
      ...structuredClone(input),
      id: id("GCASE"),
      operationId,
      version: 1,
      supersedesId: "",
      status: "Draft",
      createdBy: actor.id,
      createdAt: this.clock(),
      verification: null,
    };
    this.repository.cases.push(c);
    this.associate(actor, c.id, input.datasetIds);
    return this.case(c.id);
  }
  associate(actor: Identity, caseId: string, datasetIds: string[]) {
    internal(actor);
    this.check();
    datasetIds.forEach((x) => this.dataset(x));
    const c = this.repository.cases.find((c) => c.id === caseId);
    if (!c) throw new Error("Golden Case not found.");
    c.datasetIds = [...new Set([...c.datasetIds, ...datasetIds])];
    this.repository.datasets
      .filter((d) => datasetIds.includes(d.id))
      .forEach((d) => {
        d.caseIds = [...new Set([...d.caseIds, c.id])];
      });
  }
  approvalStatus(caseId: string) {
    return this.case(caseId).status;
  }
  coverage(demandId: string, context: string) {
    return this.cases()
      .filter((c) => c.demandId === demandId && c.context === context)
      .map((c) => ({
        caseId: c.id,
        revisionId: c.revisionId,
        status: c.status,
        datasetIds: c.datasetIds,
      }));
  }
  review(actor: Identity, caseId: string) {
    internal(actor);
    this.check();
    const c = this.repository.cases.find((c) => c.id === caseId);
    if (!c || c.status !== "Draft") throw new Error("Only a Draft case can enter review.");
    if (!c.experimentId || !c.revisionId || c.operationId.startsWith("seed-edge-"))
      throw new Error("Create the case from an exact answer revision before independent review.");
    c.status = "Under Review";
  }
  approve(actor: Identity, caseId: string, independentlyVerified: boolean, evidence: string) {
    internal(actor);
    this.check();
    const c = this.repository.cases.find((c) => c.id === caseId);
    if (!c || c.status !== "Under Review") throw new Error("The case must be Under Review first.");
    if (!independentlyVerified || !evidence.trim() || actor.id === c.createdBy)
      throw new Error(
        "Independent verification requires a different authorized internal reviewer and supporting verification evidence.",
      );
    c.status = "Approved / Golden";
    c.verification = { by: actor.id, at: this.clock(), evidence };
    const prior = this.repository.cases.find((x) => x.id === c.supersedesId);
    if (prior) prior.status = "Superseded";
  }
  revise(
    actor: Identity,
    caseId: string,
    changes: Pick<CaseInput, "expectedResults" | "interpretation" | "criteria">,
    operationId: string,
  ) {
    const source = this.case(caseId);
    internal(actor);
    const previous = this.repository.cases.find((c) => c.operationId === operationId);
    if (previous) return structuredClone(previous);
    const next = this.createCase(
      actor,
      { ...source, ...changes, humanReviewed: true },
      operationId,
    );
    const c = this.repository.cases.find((c) => c.id === next.id);
    if (!c) throw new Error("Revision not found.");
    c.version = source.version + 1;
    c.supersedesId = source.id;
    return this.case(c.id);
  }
  archive(actor: Identity, caseId: string) {
    internal(actor);
    this.check();
    const c = this.repository.cases.find((c) => c.id === caseId);
    if (!c) throw new Error("Case not found.");
    c.status = "Archived";
  }
}
