// Phase 2 experimentation, partner collaboration and validation records.
// Visibility and permission rules are enforced in these service functions, not in navigation.
import { stamp, makeSubmission, type Domain, type Submission } from "./model";
import { mockDevHarmony } from "./services";
import {
  fixtures,
  taskFixtures,
  fixtureVersion,
  money,
  overdueInvoices,
  prioritiseByBalance,
  prioritiseWeighted,
  cashReconciliation,
  duplicateSupplierInvoices,
  addDays,
  type Fixture,
} from "./fixtures";

export type IdentityKind = "internal" | "partner";
export interface Identity {
  id: string;
  name: string;
  kind: IdentityKind;
  orgId: string;
  roles: string[];
  title: string;
}
export const organizations = [
  { id: "ORG-AURUMI", name: "Aurumi", type: "Internal" },
  { id: "ORG-NSA", name: "Northstar Advisory", type: "Accounting advisory partner" },
  { id: "ORG-MER", name: "Meridian Partners", type: "Business consulting partner" },
];
export const identities: Identity[] = [
  {
    id: "USR-AR",
    name: "Ananya Rao",
    kind: "internal",
    orgId: "ORG-AURUMI",
    roles: ["Aurumi Personnel"],
    title: "Demand Studio lead",
  },
  {
    id: "USR-MC",
    name: "Marcus Chen",
    kind: "internal",
    orgId: "ORG-AURUMI",
    roles: ["Aurumi Personnel"],
    title: "AI engineering",
  },
  {
    id: "PTN-KM",
    name: "Kavya Menon",
    kind: "partner",
    orgId: "ORG-NSA",
    roles: ["Contributor", "Tester", "Domain Validator"],
    title: "Senior accountant",
  },
  {
    id: "PTN-RI",
    name: "Rohan Iyer",
    kind: "partner",
    orgId: "ORG-NSA",
    roles: ["Partner Administrator", "Contributor"],
    title: "Practice partner",
  },
  {
    id: "PTN-ER",
    name: "Elena Ruiz",
    kind: "partner",
    orgId: "ORG-MER",
    roles: ["Contributor", "Tester", "Domain Validator"],
    title: "Finance consultant",
  },
];
export const orgName = (orgId: string) => organizations.find((o) => o.id === orgId)?.name ?? orgId;
export function identity(idValue: string) {
  return identities.find((i) => i.id === idValue) ?? identities[0]!;
}
export function permits(actor: Identity, permission: string) {
  return mockDevHarmony.permits(actor.roles, permission);
}

export const environmentTypes = [
  "Synthetic Fixture",
  "Provider Sandbox",
  "Internal Test Environment",
  "Simulated Workflow Environment",
];
export const environmentStatuses = ["Draft", "Available", "Unavailable", "Archived"];
export interface TestEnvironment {
  id: string;
  name: string;
  description: string;
  connectors: string[];
  businessProfile: string;
  industry: string;
  region: string;
  currency: string;
  type: string;
  fixtureId: string;
  fixtureVersion: string;
  referenceDate: string;
  status: string;
  programIds: string[];
  authorizedOrgIds: string[];
  limitations: string[];
}
export interface Method {
  id: string;
  name: string;
  demandId: string;
  workflow: boolean;
}
export const methods: Method[] = [
  {
    id: "MTH-AR-OVERDUE-1",
    name: "Overdue invoice retrieval",
    demandId: "DEM-P01",
    workflow: false,
  },
  {
    id: "MTH-COLL-BAL-1",
    name: "Collection priority · outstanding balance",
    demandId: "DEM-P02",
    workflow: false,
  },
  {
    id: "MTH-COLL-AGE-2",
    name: "Collection priority · ageing and payment behaviour",
    demandId: "DEM-P02",
    workflow: false,
  },
  {
    id: "MTH-CASH-RECON-1",
    name: "Profit-to-cash reconciliation (indirect method)",
    demandId: "DEM-P03",
    workflow: false,
  },
  {
    id: "MTH-DUP-SUP-1",
    name: "Potential duplicate supplier invoice screening",
    demandId: "DEM-P04",
    workflow: false,
  },
  {
    id: "MTH-TASK-SIM-1",
    name: "Simulated collection follow-up tasks",
    demandId: "DEM-P05",
    workflow: true,
  },
];
export const methodName = (m: string) => methods.find((x) => x.id === m)?.name ?? m;
/** A method is applicable only to the business outcome (Demand) it was approved for. */
export function compatibleMethods(demandId: string) {
  return methods.filter((m) => m.demandId === demandId);
}
export function methodCompatibility(demandId: string, methodId: string) {
  const method = methods.find((m) => m.id === methodId);
  if (!compatibleMethods(demandId).length)
    return `Unsupported: no approved experimental method addresses ${demandId}. No answer was generated.`;
  if (!method) return "Select an approved experimental method.";
  if (method.demandId !== demandId)
    return `Unsupported: ${method.name} does not address the business outcome of ${demandId}.`;
  return "";
}
/** Workflow methods need the simulated workspace; data methods need accounting records. */
function environmentFits(method: Method, e: TestEnvironment) {
  if (method.workflow && e.type !== "Simulated Workflow Environment")
    return `${method.name} requires the simulated Aurumi Tasks environment.`;
  if (!method.workflow && !fixtures[e.fixtureId])
    return `${e.id} does not hold the accounting records required by ${method.name}.`;
  return "";
}
// Deterministic keyword routing for Explore with Aura; no language model is involved.
export function routeQuestion(question: string): string {
  const q = question.toLowerCase();
  if (/(task|follow[- ]?up)/.test(q)) return "MTH-TASK-SIM-1";
  if (/duplicate/.test(q)) return "MTH-DUP-SUP-1";
  if (/cash/.test(q) && /profit/.test(q)) return "MTH-CASH-RECON-1";
  if (/(prioriti[sz]e|collect first|contact first|collections?)/.test(q)) return "MTH-COLL-AGE-2";
  if (/overdue/.test(q) && /(invoice|receivable|customer)/.test(q)) return "MTH-AR-OVERDUE-1";
  return "";
}

export interface RunResult {
  supported: boolean;
  simulated: boolean;
  answer: string;
  columns: string[];
  rows: string[][];
  figures: { label: string; value: string }[];
  evidence: string[];
  assumptions: string[];
  limitations: string[];
}
export interface Run {
  id: string;
  revision: number;
  methodId: string;
  parameters: Record<string, string>;
  environmentId: string;
  fixtureId: string;
  fixtureVersion: string;
  relatedFixtures: string[];
  reviewOrgIds: string[];
  referenceDate: string;
  ranAt: string;
  ranBy: string;
  status: "Completed" | "Failed";
  result: RunResult;
}
export const executionStatuses = ["Not Run", "Running", "Completed", "Failed"];
export interface Experiment {
  id: string;
  demandId: string;
  programId: string;
  intentId: string;
  skillId: string;
  connectors: string[];
  context: string;
  environmentId: string;
  fixtureId: string;
  fixtureVersion: string;
  question: string;
  parameters: Record<string, string>;
  businessContext: string;
  methodId: string;
  createdBy: string;
  createdByOrgId: string;
  created: string;
  status: string;
  runs: Run[];
  limitations: string[];
  assignedOrgIds: string[];
  internalNotes: string;
  /** Internal, Partner Private (originating org only) or Program Shared (explicitly published). */
  visibility: string;
  /** Partner organization whose private contribution or exploration produced this experiment. */
  originOrgId: string;
  /** Curated wording shown to organizations other than the origin once published. */
  sharedQuestion: string;
}
export const feedbackTypes = [
  "Satisfactory",
  "Incorrect",
  "Incomplete",
  "Unclear Presentation",
  "Improvement Suggested",
  "Not Applicable",
];
export const visibilities = ["Internal", "Partner Private", "Program Shared"];
export interface Feedback {
  id: string;
  experimentId: string;
  revisionId: string;
  reviewer: string;
  reviewerOrgId: string;
  reviewerRole: string;
  type: string;
  rating: number | null;
  comments: string;
  requestedChanges: string;
  timestamp: string;
  visibility: string;
  orgId: string;
}
export const dimensions = ["Business validation", "Data verification", "Technical validation"];
export const decisions = ["Accepted", "Changes Requested", "Rejected", "Not Applicable"];
export interface ValidationRecord {
  id: string;
  demandId: string;
  experimentId: string;
  revisionId: string;
  context: string;
  fixtureVersion: string;
  dimension: string;
  reviewer: string;
  reviewerOrgId: string;
  reviewerRole: string;
  decision: string;
  comments: string;
  justification: string;
  timestamp: string;
}
export interface ContextMark {
  id: string;
  demandId: string;
  context: string;
  revisionId: string;
  by: string;
  at: string;
  publishedForPartners?: boolean;
}
export interface CatalogueItem {
  id: string;
  programId: string;
  question: string;
  outcome: string;
  category: string;
  connectors: string[];
  environmentIds: string[];
  maturity: string;
  guidance: string;
  demandId: string;
  intentId: string;
  methodId: string;
  status: "Draft" | "Published" | "Withdrawn";
  history: string[];
}
export interface Lab {
  version: number;
  identityId: string;
  sequence: number;
  environments: TestEnvironment[];
  memberships: { programId: string; orgId: string }[];
  inactiveIdentityIds: string[];
  catalogue: CatalogueItem[];
  experiments: Experiment[];
  feedback: Feedback[];
  validations: ValidationRecord[];
  marks: ContextMark[];
  /** Explicit, sanitized downstream publications only; not engineering packages. */
  implementationPublications?: {
    handoffId: string;
    demandId: string;
    context: string;
    revisionId: string;
    orgId: string;
    status: string;
    at: string;
    simulated: true;
    withdrawnAt?: string;
  }[];
}

function env(
  idValue: string,
  name: string,
  connector: string,
  profile: string,
  region: string,
  currency: string,
  type: string,
  fixtureId: string,
  orgs: string[],
): TestEnvironment {
  return {
    id: idValue,
    name,
    description: `Synthetic ${profile.toLowerCase()} business for controlled experimentation.`,
    connectors: [connector],
    businessProfile: profile,
    industry: profile.includes("services") ? "Professional Services" : "Wholesale & Distribution",
    region,
    currency,
    type,
    fixtureId,
    fixtureVersion: fixtureVersion(fixtureId),
    referenceDate: "2026-10-31",
    status: "Available",
    programIds: ["PRG-001"],
    authorizedOrgIds: orgs,
    limitations: [
      "Mock connection; no live accounting system is reached.",
      "Small synthetic dataset sufficient for the five pilot demands only.",
    ],
  };
}
export function seedEnvironments(): TestEnvironment[] {
  const both = ["ORG-NSA", "ORG-MER"];
  return [
    env(
      "TALLY-IN-01",
      "Tally · Indian wholesale distributor",
      "TallyPrime",
      "Wholesale and distribution",
      "India",
      "INR",
      "Synthetic Fixture",
      "FX-TALLY-IN-01",
      both,
    ),
    env(
      "TALLY-IN-02",
      "Tally · Indian professional services firm",
      "TallyPrime",
      "Professional services",
      "India",
      "INR",
      "Synthetic Fixture",
      "FX-TALLY-IN-02",
      both,
    ),
    env(
      "QB-US-01",
      "QuickBooks · US wholesale distributor",
      "QuickBooks Online",
      "Wholesale and distribution",
      "United States",
      "USD",
      "Provider Sandbox",
      "FX-QB-US-01",
      both,
    ),
    env(
      "QB-US-02",
      "QuickBooks · US professional services firm",
      "QuickBooks Online",
      "Professional services",
      "United States",
      "USD",
      "Provider Sandbox",
      "FX-QB-US-02",
      ["ORG-MER"],
    ),
    {
      ...env(
        "AURUMI-TASKS-SIM",
        "Aurumi Tasks · simulated workflow",
        "Aurumi Tasks (simulated)",
        "Collections operations",
        "Global",
        "",
        "Simulated Workflow Environment",
        "FX-AURUMI-TASKS-01",
        both,
      ),
      industry: "Cross-industry",
      description: "Simulated task workspace. Proposed tasks are never created in a real system.",
      limitations: [
        "Simulated actions only; no task is created and no customer is contacted.",
        "Requires a source accounting environment for receivables data.",
      ],
    },
  ];
}
const catalogueSeed: [string, string, string, string, string, string[], "Draft" | "Published"][] = [
  [
    "DEM-P01",
    "MTH-AR-OVERDUE-1",
    "Which customer invoices are overdue?",
    "Reduce overdue receivables and improve visibility.",
    "Accounts Receivable",
    ["TALLY-IN-01", "TALLY-IN-02", "QB-US-01", "QB-US-02"],
    "Published",
  ],
  [
    "DEM-P02",
    "MTH-COLL-AGE-2",
    "Which customers should I prioritize for collections?",
    "Focus collections on the highest-impact customers.",
    "Accounts Receivable",
    ["TALLY-IN-01", "QB-US-01"],
    "Published",
  ],
  [
    "DEM-P03",
    "MTH-CASH-RECON-1",
    "Why am I short of cash despite making a profit?",
    "Understand cash constraints despite profitability.",
    "Cash Flow And Liquidity",
    ["TALLY-IN-01", "QB-US-01", "QB-US-02"],
    "Published",
  ],
  [
    "DEM-P04",
    "MTH-DUP-SUP-1",
    "Are there any potentially duplicate supplier invoices?",
    "Prevent duplicate payments and improve accounting integrity.",
    "Accounting Integrity",
    ["TALLY-IN-01", "QB-US-01"],
    "Draft",
  ],
  [
    "DEM-P05",
    "MTH-TASK-SIM-1",
    "Create follow-up tasks for the customers who should be prioritized for collections.",
    "Coordinate collection activity across accounting and CRM.",
    "Collections Workflow",
    ["AURUMI-TASKS-SIM"],
    "Published",
  ],
];

// ---------- Experimentation service ----------
export interface NewExperiment {
  demandId: string;
  environmentId: string;
  question: string;
  methodId: string;
  parameters?: Record<string, string>;
  businessContext?: string;
  programId?: string;
  intentId?: string;
  skillId?: string;
  /** Set when an internal experiment investigates a partner-private contribution. */
  originOrgId?: string;
}
export interface ExperimentationService {
  readonly phase: 2;
  authorize(environmentId: string, actor: Identity, programId: string): string;
  create(actor: Identity, input: NewExperiment): Experiment;
  run(
    experimentId: string,
    actor: Identity,
    changes?: { methodId?: string; parameters?: Record<string, string> },
  ): Run;
  explore(
    actor: Identity,
    input: { programId: string; environmentId: string; question: string; catalogueItemId?: string },
  ): { experiment: Experiment; run: Run } | { unsupported: string };
}
export class MockExperimentationService implements ExperimentationService {
  readonly phase = 2 as const;
  constructor(
    private lab: Lab,
    private domain: Domain,
    private clock: () => string = stamp,
  ) {}
  authorize(environmentId: string, actor: Identity, programId: string) {
    const e = this.lab.environments.find((x) => x.id === environmentId);
    if (!e) return "Test environment not found.";
    if (e.status !== "Available")
      return `${e.id} is ${e.status}. Only available environments can be used for experimentation.`;
    if (!e.programIds.includes(programId))
      return `${e.id} is not approved for program ${programId}.`;
    if (actor.kind === "partner") {
      if (this.lab.inactiveIdentityIds.includes(actor.id))
        return "This demonstration participant has been deactivated by their administrator.";
      if (!permits(actor, "experiment.run"))
        return "Your role does not permit running experiments. A Tester role is required.";
      if (!isMember(this.lab, actor.orgId, programId))
        return "Your organization is not a participant in this program.";
      if (!e.authorizedOrgIds.includes(actor.orgId))
        return `${orgName(actor.orgId)} is not authorized to use ${e.id}.`;
    }
    return "";
  }
  /** Supporting accounting source for workflow runs: must be approved, available and authorized. */
  private sourceFor(sourceId: string, actor: Identity, programId: string) {
    const source = this.lab.environments.find((x) => x.id === sourceId);
    if (!source) throw new Error("Select a source accounting environment for the tasks.");
    if (source.type === "Simulated Workflow Environment" || !fixtures[source.fixtureId])
      throw new Error(`${source.id} is not an accounting source environment.`);
    const denySource = this.authorize(source.id, actor, programId);
    if (denySource) throw new Error(`Source environment denied: ${denySource}`);
    return source;
  }
  create(actor: Identity, input: NewExperiment) {
    const demand = this.domain.demands.find((d) => d.id === input.demandId);
    if (!demand) throw new Error("Demand not found.");
    if (!input.question.trim()) throw new Error("Enter the question being investigated.");
    const incompatible = methodCompatibility(demand.id, input.methodId);
    if (incompatible) throw new Error(incompatible);
    const method = methods.find((m) => m.id === input.methodId)!;
    const programId = input.programId ?? demand.programIds[0] ?? "";
    const denied = this.authorize(input.environmentId, actor, programId);
    if (denied) throw new Error(`Experiment denied: ${denied}`);
    const e = this.lab.environments.find((x) => x.id === input.environmentId)!;
    const fit = environmentFits(method, e);
    if (fit) throw new Error(`Experiment denied: ${fit}`);
    const parameters = { ...input.parameters };
    if (!method.workflow) delete parameters["sourceEnvironmentId"];
    let context = e.connectors[0] ?? "";
    const connectorsUsed = [...e.connectors];
    if (method.workflow) {
      const source = this.sourceFor(parameters["sourceEnvironmentId"] ?? "", actor, programId);
      context = source.connectors[0] ?? context;
      connectorsUsed.unshift(...source.connectors);
    }
    this.lab.sequence += 1;
    const experiment: Experiment = {
      id: `EXP-${String(this.lab.sequence).padStart(4, "0")}`,
      demandId: demand.id,
      programId,
      intentId: input.intentId ?? demand.entityIds.find((x) => x.startsWith("INT")) ?? "",
      skillId: input.skillId ?? "",
      connectors: connectorsUsed,
      context,
      environmentId: e.id,
      fixtureId: e.fixtureId,
      fixtureVersion: e.fixtureVersion,
      question: input.question,
      parameters,
      businessContext: input.businessContext ?? "",
      methodId: method.id,
      createdBy: actor.name,
      createdByOrgId: actor.orgId,
      created: this.clock(),
      status: "Not Run",
      runs: [],
      limitations: [...e.limitations],
      assignedOrgIds: actor.kind === "partner" ? [actor.orgId] : [],
      internalNotes: "",
      visibility: actor.kind === "partner" ? "Partner Private" : "Internal",
      originOrgId: actor.kind === "partner" ? actor.orgId : (input.originOrgId ?? ""),
      sharedQuestion: "",
    };
    this.lab.experiments.unshift(experiment);
    return experiment;
  }
  run(
    experimentId: string,
    actor: Identity,
    changes: { methodId?: string; parameters?: Record<string, string> } = {},
  ) {
    const exp = this.lab.experiments.find((x) => x.id === experimentId);
    if (!exp) throw new Error("Experiment not found.");
    if (exp.runs.length && actor.kind === "partner")
      throw new Error("Only Aurumi personnel can create revised answers. Request an improvement.");
    if (actor.kind === "partner" && !canOrgViewExperiment(this.lab, actor.orgId, exp))
      throw new Error("This experiment is not assigned to your organization.");
    const denied = this.authorize(exp.environmentId, actor, exp.programId);
    if (denied) throw new Error(`Execution denied: ${denied}`);
    const methodId = changes.methodId ?? exp.methodId;
    const incompatible = methodCompatibility(exp.demandId, methodId);
    if (incompatible) throw new Error(incompatible);
    const method = methods.find((m) => m.id === methodId)!;
    const parameters = { ...exp.parameters, ...changes.parameters };
    if (!method.workflow) delete parameters["sourceEnvironmentId"];
    const e = this.lab.environments.find((x) => x.id === exp.environmentId)!;
    const fit = environmentFits(method, e);
    if (fit) throw new Error(`Execution denied: ${fit}`);
    if (method.workflow) {
      const source = this.sourceFor(parameters["sourceEnvironmentId"] ?? "", actor, exp.programId);
      if ((source.connectors[0] ?? "") !== exp.context)
        throw new Error(
          `The source connector would change from ${exp.context} to ${source.connectors[0]}. Create a new experiment under ${exp.demandId} for that connector instead of a revision.`,
        );
    }
    exp.status = "Running";
    const { result, related } = execute(methodId, e, parameters, this.lab);
    const run: Run = {
      id: `${exp.id}-R${exp.runs.length + 1}`,
      revision: exp.runs.length + 1,
      methodId,
      parameters,
      environmentId: e.id,
      fixtureId: e.fixtureId,
      fixtureVersion: e.fixtureVersion,
      relatedFixtures: related,
      reviewOrgIds: [],
      referenceDate: e.referenceDate,
      ranAt: this.clock(),
      ranBy: actor.name,
      status: result.supported ? "Completed" : "Failed",
      result,
    };
    exp.runs.push(run);
    exp.methodId = methodId;
    exp.parameters = parameters;
    exp.status = run.status;
    return run;
  }
  explore(
    actor: Identity,
    input: { programId: string; environmentId: string; question: string; catalogueItemId?: string },
  ): { experiment: Experiment; run: Run } | { unsupported: string } {
    const item = input.catalogueItemId
      ? partnerCatalogue(this.lab, actor, input.programId).find(
          (c) => c.id === input.catalogueItemId,
        )
      : undefined;
    const full = item ? this.lab.catalogue.find((c) => c.id === item.id) : undefined;
    const methodId = full?.methodId ?? routeQuestion(input.question);
    const method = methods.find((m) => m.id === methodId);
    if (!method)
      return {
        unsupported:
          "This question is not supported by the approved experimental methods for this program. No answer was generated. You can submit it to Aurumi as a new contribution.",
      };
    const demand = this.domain.demands.find((d) => d.id === method.demandId);
    if (!demand || !demand.programIds.includes(input.programId))
      return { unsupported: "This question is not available for experimentation in this program." };
    const e = this.lab.environments.find((x) => x.id === input.environmentId);
    if (method.workflow && e?.type !== "Simulated Workflow Environment")
      return {
        unsupported:
          "Actions can only be explored in the simulated Aurumi Tasks environment. Select it and ask again.",
      };
    const parameters: Record<string, string> = {};
    if (method.workflow) {
      const source = this.lab.environments.find(
        (x) =>
          x.status === "Available" &&
          x.type !== "Simulated Workflow Environment" &&
          !this.authorize(x.id, actor, input.programId),
      );
      if (source) parameters["sourceEnvironmentId"] = source.id;
    }
    const experiment = this.create(actor, {
      demandId: demand.id,
      environmentId: input.environmentId,
      question: input.question,
      methodId,
      parameters,
      programId: input.programId,
    });
    return { experiment, run: this.run(experiment.id, actor) };
  }
}
function limitation(message: string): RunResult {
  return {
    supported: false,
    simulated: false,
    answer: message,
    columns: [],
    rows: [],
    figures: [],
    evidence: [],
    assumptions: [],
    limitations: [message],
  };
}
const synthetic =
  "Experimental answer generated from a synthetic fixture; not live accounting data.";
function execute(
  methodId: string,
  e: TestEnvironment,
  parameters: Record<string, string>,
  lab: Lab,
): { result: RunResult; related: string[] } {
  const method = methods.find((m) => m.id === methodId)!;
  if (method.workflow) {
    if (e.type !== "Simulated Workflow Environment")
      return {
        result: limitation(
          "Follow-up tasks require the simulated Aurumi Tasks environment. No action was taken.",
        ),
        related: [],
      };
    const source = lab.environments.find((x) => x.id === parameters["sourceEnvironmentId"]);
    const fx = source ? fixtures[source.fixtureId] : undefined;
    const tasks = taskFixtures[e.fixtureId];
    if (!source || !fx || !tasks)
      return {
        result: limitation("Source receivables data is unavailable. No action was taken."),
        related: [],
      };
    const top = prioritiseWeighted(fx).slice(0, 3);
    return {
      related: [`${fx.id}@${fx.version}`],
      result: {
        supported: true,
        simulated: true,
        answer: `SIMULATED ACTION. ${top.length} follow-up tasks were proposed for the highest collection priorities in ${source.id}. No task was created, no customer was contacted and no external system was modified.`,
        columns: [
          "Task",
          "Customer",
          "Collection objective",
          "Suggested assignee",
          "Suggested due date",
          "Simulated outcome",
        ],
        rows: top.map((p, i) => [
          `SIM-TASK-${String(i + 1).padStart(3, "0")}`,
          p.customer,
          `Collect ${money(fx, p.overdue)} across ${p.invoices} overdue invoice${p.invoices > 1 ? "s" : ""}`,
          tasks.assignees[i % tasks.assignees.length] ?? "",
          addDays(tasks.referenceDate, i + 1),
          "Simulated · not created",
        ]),
        figures: [
          { label: "Proposed tasks", value: String(top.length) },
          {
            label: "Overdue value covered",
            value: money(
              fx,
              top.reduce((s, p) => s + p.overdue, 0),
            ),
          },
          { label: "Source fixture", value: `${fx.id} v${fx.version}` },
        ],
        evidence: top.map(
          (p) => `${fx.id}@${fx.version}: ${p.customer} — priority score ${p.score}`,
        ),
        assumptions: [
          "Priorities use the synthetic ageing and payment-behaviour rule (MTH-COLL-AGE-2).",
          "Due dates are offset from the task fixture reference date.",
        ],
        limitations: [
          "Simulated action only. No real task creation, customer communication or system change.",
        ],
      },
    };
  }
  const fx: Fixture | undefined = fixtures[e.fixtureId];
  if (!fx)
    return {
      result: limitation(
        `${e.id} does not hold accounting records required by ${method.name}. No answer was generated.`,
      ),
      related: [],
    };
  const ref = `${fx.id}@${fx.version}`;
  const base = {
    supported: true,
    simulated: false,
    assumptions: [`All figures use reference date ${fx.referenceDate}.`],
    limitations: [synthetic],
  };
  if (methodId === "MTH-AR-OVERDUE-1") {
    const rows = overdueInvoices(fx);
    const total = rows.reduce((s, r) => s + r.outstanding, 0);
    return {
      related: [],
      result: {
        ...base,
        answer: `${rows.length} customer invoices are overdue as of ${fx.referenceDate}, totalling ${money(fx, total)}.`,
        columns: ["Customer", "Invoice", "Due date", "Outstanding balance", "Days overdue"],
        rows: rows.map((r) => [
          r.customer,
          r.ref,
          r.due,
          money(fx, r.outstanding),
          String(r.daysOverdue),
        ]),
        figures: [
          { label: "Total overdue", value: money(fx, total) },
          { label: "Overdue invoices", value: String(rows.length) },
          { label: "Reference date", value: fx.referenceDate },
        ],
        evidence: rows.map((r) => `${ref}: ${r.ref} due ${r.due}, paid ${money(fx, r.paid)}`),
        assumptions: [
          ...base.assumptions,
          "An invoice is overdue when it has an unpaid balance and its due date precedes the reference date.",
        ],
      },
    };
  }
  if (methodId === "MTH-COLL-BAL-1" || methodId === "MTH-COLL-AGE-2") {
    const weighted = methodId === "MTH-COLL-AGE-2";
    const list = weighted ? prioritiseWeighted(fx) : prioritiseByBalance(fx);
    return {
      related: [],
      result: {
        ...base,
        answer: weighted
          ? `Prioritize ${list[0]?.customer} first. Ranking combines overdue balance, ageing and recorded payment behaviour (synthetic rule).`
          : `Prioritize ${list[0]?.customer} first. Ranking uses outstanding overdue balance only (synthetic rule).`,
        columns: weighted
          ? [
              "Rank",
              "Customer",
              "Overdue balance",
              "Oldest days overdue",
              "Payment behaviour",
              "Score",
              "Reason",
            ]
          : [
              "Rank",
              "Customer",
              "Overdue balance",
              "Oldest days overdue",
              "Payment behaviour",
              "Reason",
            ],
        rows: list.map((p) => [
          String(p.rank),
          p.customer,
          money(fx, p.overdue),
          String(p.oldestDays),
          p.behaviour.label,
          ...(weighted ? [String(p.score)] : []),
          p.reason,
        ]),
        figures: [
          { label: "Customers with overdue balances", value: String(list.length) },
          {
            label: "Total overdue",
            value: money(
              fx,
              list.reduce((s, p) => s + p.overdue, 0),
            ),
          },
          {
            label: "Prioritization rule",
            value: weighted ? "Synthetic 50/30/20 weighting" : "Balance only",
          },
        ],
        evidence: list.map(
          (p) =>
            `${ref}: ${p.customer} — ${p.invoices} overdue invoices, ${p.behaviour.payments} recorded payments`,
        ),
        assumptions: [
          ...base.assumptions,
          weighted
            ? "Synthetic rule: 50% overdue balance, 30% oldest ageing (capped at 90 days), 20% average days late (capped at 45 days)."
            : "Synthetic rule: customers are ranked by total overdue balance.",
        ],
      },
    };
  }
  if (methodId === "MTH-CASH-RECON-1") {
    const r = cashReconciliation(fx);
    const drags = r.lines
      .slice(1)
      .filter((l) => l.amount < 0)
      .sort((a, b) => a.amount - b.amount);
    return {
      related: [],
      result: {
        ...base,
        answer: `The business made a net profit of ${money(fx, r.netProfit)}, but cash moved by ${money(fx, r.netCashMovement)}. The largest drains were ${drags
          .slice(0, 2)
          .map((d) => `${d.label.toLowerCase()} (${money(fx, -d.amount)})`)
          .join(
            " and ",
          )}. Profit is recorded when sales are invoiced, while cash arrives only when customers pay.`,
        columns: ["Reconciliation line", "Amount"],
        rows: [
          ...r.lines.map((l) => [l.label, money(fx, l.amount)]),
          ["Net cash movement", money(fx, r.netCashMovement)],
          ["Opening cash", money(fx, r.openingCash)],
          ["Closing cash", money(fx, r.closingCash)],
        ],
        figures: [
          { label: "Net profit", value: money(fx, r.netProfit) },
          { label: "Net cash movement", value: money(fx, r.netCashMovement) },
          { label: "Closing cash", value: money(fx, r.closingCash) },
        ],
        evidence: [
          `${ref}: revenue ${money(fx, r.revenue)}, cost of sales ${money(fx, fx.costOfSales)}, expenses ${money(fx, r.expenses)}`,
          `${ref}: receivables ${money(fx, fx.receivablesOpening)} → ${money(fx, r.receivablesClosing)} (sum of open invoices)`,
          `${ref}: payables ${money(fx, fx.payablesOpening)} → ${money(fx, r.payablesClosing)} (sum of unpaid bills)`,
          fx.hasInventory
            ? `${ref}: inventory ${money(fx, fx.inventoryOpening)} → ${money(fx, fx.inventoryClosing)}`
            : `${ref}: no inventory held by this business`,
        ],
        assumptions: [
          ...base.assumptions,
          "Indirect method: net profit adjusted for non-cash items, working capital, investing and financing movements.",
        ],
      },
    };
  }
  const groups = duplicateSupplierInvoices(fx);
  return {
    related: [],
    result: {
      ...base,
      answer: groups.length
        ? `${groups.length} groups of potentially duplicate supplier invoices were flagged for review. These are potential duplicates, not confirmed accounting errors.`
        : "No potentially duplicate supplier invoices were flagged.",
      columns: [
        "Group",
        "Supplier",
        "Bill",
        "Supplier invoice no.",
        "Amount",
        "Invoice date",
        "Reason flagged",
      ],
      rows: groups.flatMap((g, i) =>
        g.bills.map((b) => [
          `G${i + 1}`,
          g.supplier,
          b.ref,
          b.supplierInvoiceNo,
          money(fx, b.amount),
          b.date,
          g.reason,
        ]),
      ),
      figures: [
        { label: "Potential duplicate groups", value: String(groups.length) },
        {
          label: "Value under review",
          value: money(
            fx,
            groups.reduce((s, g) => s + (g.bills[1]?.amount ?? 0), 0),
          ),
        },
      ],
      evidence: groups.map((g) => `${ref}: ${g.bills.map((b) => b.ref).join(", ")}`),
      assumptions: [
        ...base.assumptions,
        "Flag when the same supplier repeats an invoice number, or repeats an amount within 7 days.",
      ],
      limitations: [
        ...base.limitations,
        "A flagged entry is a potential duplicate for review, not a confirmed accounting error.",
      ],
    },
  };
}

// ---------- Feedback and validation ----------
// Sequential IDs keep seeded records deterministic between server render and browser.
function nextId(lab: Lab, prefix: string) {
  lab.sequence += 1;
  return `${prefix}-${String(lab.sequence).padStart(4, "0")}`;
}
export function addFeedback(
  lab: Lab,
  actor: Identity,
  input: {
    experimentId: string;
    revisionId: string;
    type: string;
    rating?: number | null;
    comments: string;
    requestedChanges?: string;
    visibility?: string;
  },
  clock = stamp,
) {
  const exp = lab.experiments.find((e) => e.id === input.experimentId);
  const run = exp?.runs.find((r) => r.id === input.revisionId);
  if (!exp || !run) throw new Error("Feedback must reference an existing answer revision.");
  if (!feedbackTypes.includes(input.type)) throw new Error("Choose a feedback type.");
  if (actor.kind === "partner") {
    if (!permits(actor, "feedback.submit")) throw new Error("Your role cannot submit feedback.");
    if (!canOrgViewRun(lab, actor.orgId, exp, run))
      throw new Error("This experiment is not assigned to your organization.");
  }
  const f: Feedback = {
    id: nextId(lab, "FBK"),
    experimentId: exp.id,
    revisionId: input.revisionId,
    reviewer: actor.name,
    reviewerOrgId: actor.orgId,
    reviewerRole: actor.roles.join(", "),
    type: input.type,
    rating: input.rating ?? null,
    comments: input.comments,
    requestedChanges: input.requestedChanges ?? "",
    timestamp: clock(),
    visibility: actor.kind === "partner" ? "Partner Private" : (input.visibility ?? "Internal"),
    orgId: actor.kind === "partner" ? actor.orgId : (exp.assignedOrgIds[0] ?? ""),
  };
  lab.feedback.push(f);
  return f;
}
export function contextKey(demandId: string, context: string) {
  return `${demandId}::${context}`;
}
export function applicableRun(lab: Lab, demandId: string, context: string) {
  const runs = lab.experiments
    // Private partner explorations are not validation candidates until Aurumi publishes them.
    .filter(
      (e) => e.demandId === demandId && e.context === context && e.visibility !== "Partner Private",
    )
    .flatMap((e) => e.runs.map((r) => ({ experiment: e, run: r })))
    .filter((x) => x.run.status === "Completed")
    .sort((a, b) => a.run.ranAt.localeCompare(b.run.ranAt));
  return runs.at(-1);
}
export function recordValidation(
  lab: Lab,
  actor: Identity,
  input: {
    experimentId: string;
    revisionId: string;
    dimension: string;
    decision: string;
    comments: string;
    justification?: string;
  },
  clock = stamp,
) {
  const exp = lab.experiments.find((e) => e.id === input.experimentId);
  const run = exp?.runs.find((r) => r.id === input.revisionId);
  if (!exp || !run) throw new Error("Validation must reference an existing answer revision.");
  if (!dimensions.includes(input.dimension)) throw new Error("Unknown validation dimension.");
  if (!decisions.includes(input.decision)) throw new Error("Choose a decision.");
  const permission =
    input.dimension === "Business validation"
      ? "validation.business"
      : input.dimension === "Data verification"
        ? "validation.data"
        : "validation.technical";
  if (!permits(actor, permission))
    throw new Error(
      input.dimension === "Business validation"
        ? "Business validation requires a Domain Validator or Aurumi reviewer."
        : `${input.dimension} is performed by authorized Aurumi personnel only.`,
    );
  if (actor.kind === "partner" && !canOrgViewRun(lab, actor.orgId, exp, run))
    throw new Error("This validation case is not assigned to your organization.");
  if (input.decision === "Not Applicable") {
    if (actor.kind !== "internal")
      throw new Error("Not Applicable decisions require internal Aurumi approval.");
    if (!input.justification?.trim())
      throw new Error("A justification is required for Not Applicable.");
  }
  const record: ValidationRecord = {
    id: nextId(lab, "VAL"),
    demandId: exp.demandId,
    experimentId: exp.id,
    revisionId: run.id,
    context: exp.context,
    fixtureVersion: `${run.fixtureId}@${run.fixtureVersion}`,
    dimension: input.dimension,
    reviewer: actor.name,
    reviewerOrgId: actor.orgId,
    reviewerRole: actor.roles.join(", "),
    decision: input.decision,
    comments: input.comments,
    justification: input.justification ?? "",
    timestamp: clock(),
  };
  lab.validations.push(record);
  return record;
}
export function contextStatus(lab: Lab, demandId: string, context: string) {
  const current = applicableRun(lab, demandId, context);
  const revisionId = current?.run.id ?? "";
  const states = dimensions.map((dimension) => {
    const latest = lab.validations
      .filter((v) => v.revisionId === revisionId && v.dimension === dimension && revisionId)
      .at(-1);
    return { dimension, state: latest?.decision ?? "Pending", record: latest };
  });
  const blockers: string[] = [];
  if (!current) blockers.push("No completed experiment revision for this implementation context.");
  states.forEach((s) => {
    if (s.state === "Not Applicable" && !s.record?.justification)
      blockers.push(`${s.dimension}: Not Applicable requires justification.`);
    else if (s.state !== "Accepted" && s.state !== "Not Applicable")
      blockers.push(`${s.dimension} is ${s.state} for ${revisionId || "the current revision"}.`);
  });
  const open = lab.feedback.filter(
    (f) =>
      f.revisionId === revisionId &&
      ["Incorrect", "Incomplete"].includes(f.type) &&
      f.requestedChanges.trim(),
  );
  if (open.length) blockers.push(`${open.length} material requested change(s) are unresolved.`);
  const mark = lab.marks.filter((m) => m.demandId === demandId && m.context === context).at(-1);
  // Current status needs the mark for this revision AND every criterion still satisfied now.
  const validated = !!mark && mark.revisionId === revisionId && blockers.length === 0;
  return {
    demandId,
    context,
    experiment: current?.experiment,
    revisionId,
    states,
    blockers,
    eligible: blockers.length === 0,
    validated,
    previousMark: mark && !validated ? mark : undefined,
  };
}
export function markValidated(
  lab: Lab,
  actor: Identity,
  demandId: string,
  context: string,
  clock = stamp,
) {
  if (!permits(actor, "context.validate"))
    throw new Error("Only authorized Aurumi personnel can mark a context Validated.");
  const status = contextStatus(lab, demandId, context);
  if (!status.eligible) throw new Error(`Cannot mark Validated: ${status.blockers.join(" ")}`);
  if (status.validated) return;
  lab.marks.push({
    id: nextId(lab, "VLD"),
    demandId,
    context,
    revisionId: status.revisionId,
    by: actor.name,
    at: clock(),
    publishedForPartners: status.experiment?.visibility === "Program Shared",
  });
}
export function contexts(domain: Domain, lab: Lab) {
  const list: { demandId: string; title: string; programIds: string[]; context: string }[] = [];
  domain.demands.forEach((d) => {
    const used = [
      ...new Set([
        ...d.connectors,
        ...lab.experiments.filter((e) => e.demandId === d.id).map((e) => e.context),
      ]),
    ];
    if (!lab.experiments.some((e) => e.demandId === d.id)) return;
    used.forEach((context) =>
      list.push({ demandId: d.id, title: d.title, programIds: d.programIds, context }),
    );
  });
  return list;
}

// ---------- Partner-facing service (returns only permitted records and fields) ----------
export function isMember(lab: Lab, orgId: string, programId: string) {
  return lab.memberships.some((m) => m.orgId === orgId && m.programId === programId);
}
function requirePartner(actor: Identity) {
  if (actor.kind !== "partner") throw new Error("Partner workspace requires a partner identity.");
}
export function partnerPrograms(lab: Lab, domain: Domain, actor: Identity) {
  requirePartner(actor);
  return domain.programs
    .filter((p) => isMember(lab, actor.orgId, p.id))
    .map((p) => ({
      id: p.id,
      name: p.name,
      description: p.description,
      objective: p.objective,
      connectors: p.connectors,
      status: p.status,
    }));
}
export function partnerEnvironments(lab: Lab, actor: Identity, programId: string) {
  requirePartner(actor);
  if (!isMember(lab, actor.orgId, programId)) return [];
  return lab.environments
    .filter(
      (e) =>
        e.status === "Available" &&
        e.programIds.includes(programId) &&
        e.authorizedOrgIds.includes(actor.orgId),
    )
    .map((e) => ({
      id: e.id,
      name: e.name,
      connectors: e.connectors,
      businessProfile: e.businessProfile,
      region: e.region,
      currency: e.currency,
      type: e.type,
      fixtureId: e.fixtureId,
      fixtureVersion: e.fixtureVersion,
      referenceDate: e.referenceDate,
      limitations: e.limitations,
    }));
}
export function partnerCatalogue(lab: Lab, actor: Identity, programId?: string) {
  requirePartner(actor);
  return lab.catalogue
    .filter(
      (c) =>
        c.status === "Published" &&
        (!programId || c.programId === programId) &&
        isMember(lab, actor.orgId, c.programId),
    )
    .map((c) => ({
      id: c.id,
      programId: c.programId,
      question: c.question,
      outcome: c.outcome,
      category: c.category,
      connectors: c.connectors,
      environmentIds: c.environmentIds.filter((x) =>
        lab.environments.some(
          (e) => e.id === x && e.status === "Available" && e.authorizedOrgIds.includes(actor.orgId),
        ),
      ),
      maturity: c.maturity,
      guidance: c.guidance,
    }));
}
export const partnerStatuses = [
  "Received",
  "Under Review",
  "Being Explored",
  "Ready for Your Review",
  "Being Refined",
  "Accepted",
  "In Development",
  "Available in Aura",
  "Under Consideration",
  "Not Currently Planned",
];
export function partnerStatus(lab: Lab, domain: Domain, sub: Submission, orgId: string) {
  if (sub.status === "New") return "Received";
  if (sub.status === "Deferred") return "Under Consideration";
  if (["Rejected", "Archived"].includes(sub.status)) return "Not Currently Planned";
  const demand = domain.demands.find((d) => d.id === sub.demandId);
  if (!demand) return "Under Review";
  const ctx = lab.experiments
    .filter((e) => e.demandId === demand.id)
    .flatMap((e) => {
      const latest = e.runs
        .filter((r) => r.status === "Completed" && canOrgViewRun(lab, orgId, e, r))
        .at(-1);
      if (!latest) return [];
      const own = partnerBusinessDecision(lab, orgId, latest.id);
      return [{ validated: partnerRunValidated(lab, orgId, latest.id), own }];
    });
  const published = (lab.implementationPublications ?? [])
    .filter(
      (p) =>
        !p.withdrawnAt &&
        p.orgId === orgId &&
        p.demandId === demand.id &&
        (!sub.connector || p.context === sub.connector),
    )
    .filter((p) =>
      lab.experiments.some(
        (e) =>
          e.demandId === demand.id &&
          e.context === p.context &&
          e.runs.some((r) => r.id === p.revisionId && canOrgViewRun(lab, orgId, e, r)) &&
          !["Changes Requested", "Rejected"].includes(
            partnerBusinessDecision(lab, orgId, p.revisionId) ?? "",
          ),
      ),
    )
    .at(-1);
  if (published) return published.status;
  if (ctx.some((c) => c.validated)) return "Accepted";
  if (ctx.some((c) => c.own === "Changes Requested" || c.own === "Rejected"))
    return "Being Refined";
  if (ctx.some((c) => !c.own)) return "Ready for Your Review";
  if (ctx.length) return "Being Explored";
  return "Under Review";
}
export function partnerContributions(lab: Lab, domain: Domain, actor: Identity) {
  requirePartner(actor);
  const org = orgName(actor.orgId);
  return domain.submissions
    .filter((s) => s.source === "Partner submission" && s.partner === org)
    .map((s) => ({
      id: s.id,
      question: s.question,
      programName: domain.programs.find((p) => p.id === s.programId)?.name ?? "Program proposal",
      submittedBy: s.submittedBy,
      created: s.created,
      suggestedPriority: s.suggestedPriority ?? "",
      context: s.context,
      progress: partnerStatus(lab, domain, s, actor.orgId),
    }));
}
export const contributionKinds = [
  "Question",
  "Business outcome",
  "Action or workflow requirement",
  "New Demand Program proposal",
];
export function partnerSubmit(
  lab: Lab,
  domain: Domain,
  actor: Identity,
  input: {
    text: string;
    kind: string;
    programId: string;
    suggestedPriority: string;
    context: string;
  },
) {
  requirePartner(actor);
  if (!permits(actor, "partner.contribute"))
    throw new Error("Your role cannot submit contributions.");
  if (lab.inactiveIdentityIds.includes(actor.id))
    throw new Error("This demonstration participant has been deactivated.");
  const proposal = input.kind === "New Demand Program proposal";
  if (!proposal && !isMember(lab, actor.orgId, input.programId))
    throw new Error("Select one of your assigned programs.");
  const sub = makeSubmission(input.text, {
    source: "Partner submission",
    sourceRef: `PARTNER-${actor.id}`,
    partner: orgName(actor.orgId),
    submittedBy: actor.name,
    programId: proposal ? "" : input.programId,
    context: `${input.kind}${input.context.trim() ? ` · ${input.context.trim()}` : ""}`,
    suggestedPriority: input.suggestedPriority,
    visibility: "Partner Private",
    history: [
      `Partner contribution received from ${orgName(actor.orgId)}; original wording preserved.`,
    ],
  });
  domain.submissions.unshift(sub);
  return sub;
}
// ---------- Review sharing (deny by default) ----------
function canOrgViewExperiment(lab: Lab, orgId: string, e: Experiment) {
  return (
    !!orgId &&
    orgId !== "ORG-AURUMI" &&
    isMember(lab, orgId, e.programId) &&
    (e.originOrgId === orgId
      ? e.visibility === "Partner Private" || e.visibility === "Program Shared"
      : e.visibility === "Program Shared" && e.assignedOrgIds.includes(orgId))
  );
}
function runEvidenceAllowed(lab: Lab, orgId: string, e: Experiment, run: Run) {
  const permitsEvidence = (id: string, fixture: string) =>
    lab.environments.some(
      (environment) =>
        environment.id === id &&
        environment.programIds.includes(e.programId) &&
        environment.authorizedOrgIds.includes(orgId) &&
        `${environment.fixtureId}@${environment.fixtureVersion}` === fixture,
    );
  if (!permitsEvidence(run.environmentId, `${run.fixtureId}@${run.fixtureVersion}`)) return false;
  const sourceId = run.parameters["sourceEnvironmentId"];
  if (!sourceId) {
    const requiresSource = methods.some((method) => method.id === run.methodId && method.workflow);
    return run.relatedFixtures.length === 0 && !requiresSource;
  }
  return run.relatedFixtures.length === 1 && permitsEvidence(sourceId, run.relatedFixtures[0]!);
}
function canOrgViewRun(lab: Lab, orgId: string, e: Experiment, run: Run) {
  return (
    canOrgViewExperiment(lab, orgId, e) &&
    (e.originOrgId === orgId || run.reviewOrgIds.includes(orgId)) &&
    runEvidenceAllowed(lab, orgId, e, run)
  );
}
function partnerBusinessDecision(lab: Lab, orgId: string, revisionId: string) {
  return lab.validations
    .filter(
      (v) =>
        v.revisionId === revisionId &&
        v.dimension === "Business validation" &&
        v.reviewerOrgId === orgId,
    )
    .at(-1)?.decision;
}
function partnerRunValidated(lab: Lab, orgId: string, revisionId: string) {
  const own = partnerBusinessDecision(lab, orgId, revisionId);
  return (
    own !== "Changes Requested" &&
    own !== "Rejected" &&
    lab.marks.some((mark) => mark.revisionId === revisionId && mark.publishedForPartners)
  );
}
/** Publishes an experiment for program review; private-origin work needs a curated question. */
export function publishReview(
  lab: Lab,
  actor: Identity,
  experimentId: string,
  sharedQuestion = "",
) {
  if (actor.kind !== "internal" || !permits(actor, "context.validate"))
    throw new Error("Only authorized Aurumi personnel can publish reviews.");
  const e = lab.experiments.find((x) => x.id === experimentId);
  if (!e) throw new Error("Experiment not found.");
  if (!e.runs.some((r) => r.status === "Completed"))
    throw new Error("Run the experiment before publishing it for review.");
  if (e.originOrgId) {
    const q = sharedQuestion.trim();
    if (!q)
      throw new Error("Enter a curated question before sharing work from a private contribution.");
    if (q.toLowerCase() === e.question.trim().toLowerCase())
      throw new Error("The curated question must not reproduce the original private wording.");
    e.sharedQuestion = q;
  } else e.sharedQuestion = sharedQuestion.trim() || e.question;
  e.visibility = "Program Shared";
  if (e.originOrgId) e.assignedOrgIds = [...new Set([e.originOrgId, ...e.assignedOrgIds])];
}
/** Assigns a published review to a program member authorized for its test evidence. */
export function assignReview(
  lab: Lab,
  actor: Identity,
  experimentId: string,
  orgId: string,
  revisionId?: string,
) {
  if (actor.kind !== "internal" || !permits(actor, "context.validate"))
    throw new Error("Only authorized Aurumi personnel can assign reviews.");
  const e = lab.experiments.find((x) => x.id === experimentId);
  if (!e) throw new Error("Experiment not found.");
  if (e.visibility !== "Program Shared" && e.originOrgId !== orgId)
    throw new Error(
      "Publish this experiment for program review before assigning other organizations.",
    );
  const run = revisionId
    ? e.runs.find((r) => r.id === revisionId && r.status === "Completed")
    : e.runs.filter((r) => r.status === "Completed").at(-1);
  if (!run) throw new Error("Select a completed answer revision.");
  const draft = { ...e, assignedOrgIds: [...e.assignedOrgIds, orgId] };
  if (!canOrgViewExperiment(lab, orgId, draft) || !runEvidenceAllowed(lab, orgId, e, run))
    throw new Error(
      `${orgName(orgId)} cannot review ${e.id}: program membership and access to its test environments are required.`,
    );
  e.assignedOrgIds = [...new Set([...e.assignedOrgIds, orgId])];
  run.reviewOrgIds = [...new Set([...run.reviewOrgIds, orgId])];
}
export function partnerExperiments(lab: Lab, actor: Identity) {
  requirePartner(actor);
  return lab.experiments
    .map((e) => ({ e, runs: e.runs.filter((r) => canOrgViewRun(lab, actor.orgId, e, r)) }))
    .filter(({ runs }) => runs.length > 0)
    .map(({ e, runs }) => ({
      environmentId: runs.at(-1)!.environmentId,
      fixture: `${runs.at(-1)!.fixtureId} v${runs.at(-1)!.fixtureVersion}`,
      id: e.id,
      programId: e.programId,
      // Shared representation: other organizations see only Aurumi's curated wording.
      question: e.originOrgId && e.originOrgId !== actor.orgId ? e.sharedQuestion : e.question,
      context: e.context,
      runs: runs.map((r) => ({
        id: r.id,
        revision: r.revision,
        ranAt: r.ranAt,
        environmentId: r.environmentId,
        fixtureId: r.fixtureId,
        fixtureVersion: r.fixtureVersion,
        relatedFixtures: r.relatedFixtures,
        referenceDate: r.referenceDate,
        status: r.status,
        result: r.result,
        validated: partnerRunValidated(lab, actor.orgId, r.id),
      })),
      feedback: lab.feedback
        .filter(
          (f) =>
            f.experimentId === e.id &&
            runs.some((r) => r.id === f.revisionId) &&
            (f.reviewerOrgId === actor.orgId ||
              (f.reviewerOrgId === "ORG-AURUMI" &&
                ((f.visibility === "Partner Private" && f.orgId === actor.orgId) ||
                  (f.visibility === "Program Shared" && e.visibility === "Program Shared")))),
        )
        .map((f) => ({
          id: f.id,
          revisionId: f.revisionId,
          reviewer: f.reviewer,
          type: f.type,
          rating: f.rating,
          comments: f.comments,
          requestedChanges: f.requestedChanges,
          timestamp: f.timestamp,
        })),
      businessValidation: lab.validations
        .filter(
          (v) =>
            v.experimentId === e.id &&
            runs.some((r) => r.id === v.revisionId) &&
            v.dimension === "Business validation" &&
            v.reviewerOrgId === actor.orgId,
        )
        .map((v) => ({
          revisionId: v.revisionId,
          decision: v.decision,
          reviewer: v.reviewer,
          timestamp: v.timestamp,
          comments: v.comments,
        })),
    }));
}
export type PartnerExperiment = ReturnType<typeof partnerExperiments>[number];

// ---------- Dashboard metrics derived from state ----------
export function labMetrics(domain: Domain, lab: Lab) {
  const all = contexts(domain, lab).map((c) => ({
    ...c,
    ...contextStatus(lab, c.demandId, c.context),
  }));
  const runs = lab.experiments.reduce((s, e) => s + e.runs.length, 0);
  return {
    experiments: lab.experiments.length,
    runs,
    awaitingReview: all.filter((c) => c.revisionId && c.states.some((s) => s.state === "Pending"))
      .length,
    partnerContributions: domain.submissions.filter((s) => s.source === "Partner submission")
      .length,
    assignedCases: all.reduce(
      (s, c) => s + c.states.filter((x) => x.state === "Pending" && c.revisionId).length,
      0,
    ),
    changesRequested: all.filter((c) => c.states.some((s) => s.state === "Changes Requested"))
      .length,
    validated: all.filter((c) => c.validated).length,
    contexts: all,
    programs: domain.programs
      .map((p) => {
        const mine = all.filter((c) => c.programIds.includes(p.id));
        return {
          id: p.id,
          name: p.name,
          total: mine.length,
          validated: mine.filter((c) => c.validated).length,
        };
      })
      .filter((p) => p.total),
    connectors: [...new Set(all.map((c) => c.context))].map((name) => ({
      name,
      total: all.filter((c) => c.context === name).length,
      validated: all.filter((c) => c.context === name && c.validated).length,
    })),
  };
}

// ---------- Seed ----------
export const LAB_VERSION = 3;

export function restoreLab(saved: Lab): Lab {
  if (saved.version === LAB_VERSION) return saved;
  if (saved.version !== 1 && saved.version !== 2) throw new Error("Unsupported saved Lab version.");
  return {
    ...saved,
    version: LAB_VERSION,
    experiments: saved.experiments.map((experiment) => {
      const originOrgId =
        experiment.originOrgId ||
        (organizations.some(
          (org) => org.type !== "Internal" && org.id === experiment.createdByOrgId,
        )
          ? experiment.createdByOrgId
          : "");
      return {
        ...experiment,
        originOrgId,
        visibility:
          saved.version === 2
            ? visibilities.includes(experiment.visibility)
              ? experiment.visibility
              : "Internal"
            : originOrgId
              ? "Partner Private"
              : "Internal",
        sharedQuestion: experiment.sharedQuestion ?? "",
        // Legacy assignments identified an experiment but never granted a specific revision.
        runs: experiment.runs.map((run) => ({ ...run, reviewOrgIds: [] })),
      };
    }),
  };
}
export function phase2Submissions(): Submission[] {
  const base = {
    source: "Partner submission",
    programId: "PRG-001",
    visibility: "Partner Private",
    status: "New",
    owner: "",
    demandId: "",
    priority: "Medium" as const,
    connector: "",
  };
  return [
    {
      ...base,
      id: "SUB-P2-001",
      question: "Can Aura show which customers have paid only part of their invoices?",
      sourceRef: "PARTNER-PTN-KM",
      partner: "Northstar Advisory",
      submittedBy: "Kavya Menon",
      created: "2026-11-27T08:15:00Z",
      connector: "TallyPrime",
      context: "Question · Month-end receivables review for wholesale clients.",
      suggestedPriority: "High",
      history: [
        "Partner contribution received from Northstar Advisory; original wording preserved.",
      ],
    },
    {
      ...base,
      id: "SUB-P2-002",
      question: "Show me customers with partial payments still outstanding.",
      sourceRef: "PARTNER-PTN-ER",
      partner: "Meridian Partners",
      submittedBy: "Elena Ruiz",
      created: "2026-11-28T14:40:00Z",
      connector: "QuickBooks Online",
      context: "Question · Client advisory calls on collections.",
      suggestedPriority: "Medium",
      history: [
        "Partner contribution received from Meridian Partners; original wording preserved.",
      ],
    },
  ];
}
export function withPhase2Domain(domain: Domain): Domain {
  const missing = phase2Submissions().filter((s) => !domain.submissions.some((x) => x.id === s.id));
  return missing.length ? { ...domain, submissions: [...missing, ...domain.submissions] } : domain;
}
export function seedLab(domain: Domain): Lab {
  const lab: Lab = {
    version: LAB_VERSION,
    identityId: "USR-AR",
    sequence: 0,
    environments: seedEnvironments(),
    memberships: [
      { programId: "PRG-001", orgId: "ORG-NSA" },
      { programId: "PRG-001", orgId: "ORG-MER" },
    ],
    inactiveIdentityIds: [],
    catalogue: catalogueSeed.map(
      ([demandId, methodId, question, outcome, category, envs, status], i) => ({
        id: `CAT-00${i + 1}`,
        programId: "PRG-001",
        question,
        outcome,
        category,
        connectors: [
          ...new Set(
            envs.flatMap((x) => seedEnvironments().find((e) => e.id === x)?.connectors ?? []),
          ),
        ],
        environmentIds: envs,
        maturity: "Experimental",
        guidance: "Answers are experimental and generated from synthetic fixtures.",
        demandId,
        intentId: domain.demands.find((d) => d.id === demandId)?.entityIds[0] ?? "",
        methodId,
        status,
        history: [
          status === "Published"
            ? "Published to PRG-001 partner catalogue (not production Aura)."
            : "Draft; internal only.",
        ],
      }),
    ),
    experiments: [],
    feedback: [],
    validations: [],
    marks: [],
  };
  let t = Date.parse("2026-11-20T09:00:00Z");
  const clock = () => new Date((t += 3_600_000)).toISOString();
  const svc = new MockExperimentationService(lab, domain, clock);
  const ar = identity("USR-AR"),
    mc = identity("USR-MC"),
    km = identity("PTN-KM"),
    er = identity("PTN-ER");
  const make = (
    demandId: string,
    envId: string,
    methodId: string,
    question: string,
    orgs: string[],
    parameters = {},
  ) => {
    const e = svc.create(ar, { demandId, environmentId: envId, methodId, question, parameters });
    svc.run(e.id, ar);
    if (orgs.length) {
      publishReview(lab, ar, e.id);
      orgs.forEach((o) => assignReview(lab, ar, e.id, o));
    }
    return e;
  };
  make("DEM-P01", "TALLY-IN-01", "MTH-AR-OVERDUE-1", "Which customer invoices are overdue?", [
    "ORG-NSA",
  ]);
  make("DEM-P01", "QB-US-01", "MTH-AR-OVERDUE-1", "Which customer invoices are overdue?", [
    "ORG-MER",
  ]);
  const p2 = make(
    "DEM-P02",
    "TALLY-IN-01",
    "MTH-COLL-BAL-1",
    "Which customers should I prioritize for collections?",
    ["ORG-NSA"],
  );
  addFeedback(
    lab,
    km,
    {
      experimentId: p2.id,
      revisionId: p2.runs[0]!.id,
      type: "Improvement Suggested",
      rating: 3,
      comments:
        "Balance alone ranks a reliable payer first. We chase the oldest, habitually late accounts first.",
      requestedChanges: "Include ageing and payment history in the ranking.",
    },
    clock,
  );
  svc.run(p2.id, ar, { methodId: "MTH-COLL-AGE-2" });
  const r2 = p2.runs[1]!.id;
  assignReview(lab, ar, p2.id, km.orgId, r2);
  recordValidation(
    lab,
    km,
    {
      experimentId: p2.id,
      revisionId: r2,
      dimension: "Business validation",
      decision: "Accepted",
      comments: "Ranking now matches how our collections team works.",
    },
    clock,
  );
  recordValidation(
    lab,
    ar,
    {
      experimentId: p2.id,
      revisionId: r2,
      dimension: "Data verification",
      decision: "Accepted",
      comments: "Balances and ageing reconcile to FX-TALLY-IN-01 v1.0.0.",
    },
    clock,
  );
  recordValidation(
    lab,
    mc,
    {
      experimentId: p2.id,
      revisionId: r2,
      dimension: "Technical validation",
      decision: "Accepted",
      comments: "Reproducible; required Tally ledgers available.",
    },
    clock,
  );
  markValidated(lab, ar, "DEM-P02", "TallyPrime", clock);
  const q2 = make(
    "DEM-P02",
    "QB-US-01",
    "MTH-COLL-AGE-2",
    "Which customers should I prioritize for collections?",
    ["ORG-MER"],
  );
  recordValidation(
    lab,
    er,
    {
      experimentId: q2.id,
      revisionId: q2.runs[0]!.id,
      dimension: "Business validation",
      decision: "Changes Requested",
      comments: "Please show the contact owner for each customer.",
    },
    clock,
  );
  make(
    "DEM-P03",
    "TALLY-IN-01",
    "MTH-CASH-RECON-1",
    "Why am I short of cash despite making a profit?",
    ["ORG-NSA"],
  );
  make(
    "DEM-P04",
    "QB-US-01",
    "MTH-DUP-SUP-1",
    "Are there any potentially duplicate supplier invoices?",
    [],
  );
  make(
    "DEM-P05",
    "AURUMI-TASKS-SIM",
    "MTH-TASK-SIM-1",
    "Create follow-up tasks for the customers who should be prioritized for collections.",
    ["ORG-NSA"],
    { sourceEnvironmentId: "TALLY-IN-01" },
  );
  return lab;
}
