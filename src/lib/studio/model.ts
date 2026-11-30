import type { AIStudioService } from "./services";
export type Kind = "Topics" | "Intents" | "Utterances" | "Business Skills";
export type Priority = "High" | "Medium" | "Low";
export interface Submission {
  id: string;
  question: string;
  source: string;
  sourceRef: string;
  partner: string;
  submittedBy: string;
  created: string;
  programId: string;
  connector: string;
  context: string;
  priority: Priority;
  visibility: string;
  suggestedPriority?: string;
  status: string;
  owner: string;
  demandId: string;
  history: string[];
}
export interface Demand {
  id: string;
  title: string;
  outcome: string;
  submissionIds: string[];
  programIds: string[];
  owner: string;
  priority: Priority;
  connectors: string[];
  entityIds: string[];
  classification: string;
  status: string;
  updated: string;
  history: string[];
}
export interface Program {
  id: string;
  name: string;
  description: string;
  objective: string;
  industry: string;
  owner: string;
  connectors: string[];
  participants: string[];
  status: string;
  created: string;
  updated: string;
  entityIds: string[];
  history: string[];
}
export interface Entity {
  id: string;
  kind: Kind;
  name: string;
  description: string;
  status: string;
  topicId: string;
  intentIds: string[];
  coverage: Record<string, string>;
  operationId: string;
}
export interface Domain {
  submissions: Submission[];
  demands: Demand[];
  programs: Program[];
}
export interface Repository {
  entities: Entity[];
  unavailable: boolean;
  connectorDemoVersion?: number;
}
export const sources = [
  "Aura unanswered question",
  "Aura unsatisfactory answer",
  "Partner submission",
  "CIA engagement",
  "Internal product team",
  "Curated catalogue",
  "Manual submission",
  "Bulk import",
];
export const submissionStatuses = [
  "New",
  "Under Review",
  "Linked to Demand",
  "Deferred",
  "Rejected",
  "Archived",
];
export const demandStatuses = [
  "Submitted",
  "Under Review",
  "Shortlisted",
  "Under Exploration",
  "Deferred",
  "Rejected",
  "Archived",
];
export const classifications = [
  "Unclassified",
  "New Intent",
  "New Utterance",
  "Missing Connector Support",
  "Answer Quality Improvement",
  "Missing Capability",
  "Missing Application Feature",
  "New Action or Workflow",
  "Evaluation Failure",
];
export const connectors = ["TallyPrime", "QuickBooks Online", "Xero", "Sage"];
export const people = ["Ananya Rao", "Marcus Chen", "Priya Sharma", "Daniel Brooks"];
export function stamp() {
  return new Date().toISOString();
}
export function id(prefix: string) {
  return `${prefix}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}
export function makeSubmission(question: string, options: Partial<Submission> = {}): Submission {
  if (!question.trim()) throw new Error("A question or requirement is required.");
  return {
    id: id("SUB"),
    question,
    source: "Manual submission",
    sourceRef: "",
    partner: "",
    submittedBy: "Ananya Rao",
    created: stamp(),
    programId: "",
    connector: "",
    context: "",
    priority: "Medium",
    visibility: options.source === "Partner submission" ? "Partner Private" : "Internal",
    status: "New",
    owner: "",
    demandId: "",
    history: ["Submission received; original wording preserved."],
    ...options,
  };
}
export function consolidate(domain: Domain, ids: string[], title: string): Domain {
  const selected = domain.submissions.filter((s) => ids.includes(s.id));
  if (!selected.length || !title.trim())
    throw new Error("Choose submissions and provide a requirement.");
  if (selected.some((s) => s.demandId))
    throw new Error("Some submissions already belong to a demand. Use Link to existing demand.");
  const demand: Demand = {
    id: id("DEM"),
    title,
    outcome: "",
    submissionIds: selected.map((s) => s.id),
    programIds: [...new Set(selected.map((s) => s.programId).filter(Boolean))],
    owner: "Ananya Rao",
    priority: "Medium",
    connectors: [...new Set(selected.map((s) => s.connector).filter(Boolean))],
    entityIds: [],
    classification: "Unclassified",
    status: "Under Review",
    updated: stamp(),
    history: [`Consolidated ${selected.length} original submissions.`],
  };
  return {
    ...domain,
    demands: [demand, ...domain.demands],
    submissions: domain.submissions.map((s) =>
      ids.includes(s.id)
        ? {
            ...s,
            demandId: demand.id,
            status: "Linked to Demand",
            history: [...s.history, `Linked to ${demand.id}`],
          }
        : s,
    ),
  };
}
export function linkSubmissions(domain: Domain, ids: string[], demandId: string): Domain {
  const demand = domain.demands.find((d) => d.id === demandId);
  if (!demand) throw new Error("Demand not found.");
  if (domain.submissions.some((s) => ids.includes(s.id) && s.demandId && s.demandId !== demandId))
    throw new Error("A selected submission already belongs to another demand.");
  return {
    ...domain,
    demands: domain.demands.map((d) =>
      d.id === demandId
        ? {
            ...d,
            submissionIds: [...new Set([...d.submissionIds, ...ids])],
            updated: stamp(),
            history: [...d.history, `Linked ${ids.length} submissions.`],
          }
        : d,
    ),
    submissions: domain.submissions.map((s) =>
      ids.includes(s.id)
        ? {
            ...s,
            demandId,
            status: "Linked to Demand",
            history: [...s.history, `Linked to ${demandId}`],
          }
        : s,
    ),
  };
}
export function metrics(domain: Domain, ai: Pick<AIStudioService, "search">) {
  let unmapped: number | null = null;
  let intents: number | null = null;
  let serviceError = "";
  try {
    const utterances = ai.search("Utterances");
    const objectives = ai.search("Intents");
    unmapped = utterances.filter((e) => !e.intentIds.length).length;
    intents = objectives.filter((e) => e.status === "Under Exploration").length;
  } catch (error) {
    serviceError = error instanceof Error ? error.message : "AI Studio metrics are unavailable.";
  }
  return {
    new: domain.submissions.filter((s) => s.status === "New").length,
    triage: domain.submissions.filter((s) => ["New", "Under Review"].includes(s.status)).length,
    demands: domain.demands.filter((d) => d.status !== "Archived").length,
    unmapped,
    intents,
    serviceError,
    programs: domain.programs.filter((p) => p.status === "Active").length,
  };
}
