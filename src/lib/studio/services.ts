import {
  id,
  type Entity,
  type Kind,
  type Repository,
  type Submission,
  makeSubmission,
} from "./model";
export interface AIStudioService {
  search(kind: Kind, query?: string): Entity[];
  create(kind: Kind, name: string, operationId: string, description?: string): Entity;
  update(
    id: string,
    changes: Partial<Pick<Entity, "topicId" | "intentIds" | "description">>,
  ): Entity;
  associate(intentId: string, skillId: string): void;
  lifecycle(id: string): string;
  coverage(id: string): Record<string, string>;
  explore(id: string, connector: string): void;
  beginDevelopment(id: string, connector: string): void;
}
export class MockAIStudioService implements AIStudioService {
  constructor(private repository: Repository) {}
  static restoreReference(repository: Repository): Repository {
    if ((repository.connectorDemoVersion ?? 0) < 1) {
      const demo = repository.entities.find((e) => e.id === "INT-012" && e.kind === "Intents");
      if (demo) {
        demo.status = "Published";
        demo.coverage["TallyPrime"] = "Published";
        demo.coverage["QuickBooks Online"] = "Not Started";
        repository.connectorDemoVersion = 1;
      }
    }
    return repository;
  }
  private check() {
    if (this.repository.unavailable)
      throw new Error(
        "Mock AI Studio is unavailable. No changes were saved. Restore the service in Administration and retry.",
      );
  }
  search(kind: Kind, query = "") {
    this.check();
    return this.repository.entities.filter(
      (e) => e.kind === kind && e.name.toLowerCase().includes(query.toLowerCase()),
    );
  }
  create(kind: Kind, name: string, operationId: string, description = "") {
    this.check();
    if (!name.trim()) throw new Error("Entity name is required.");
    const previous = this.repository.entities.find((e) => e.operationId === operationId);
    if (previous) return previous;
    const entity: Entity = {
      id: id(
        kind === "Intents"
          ? "INT"
          : kind === "Topics"
            ? "TOP"
            : kind === "Utterances"
              ? "UTT"
              : "SKL",
      ),
      kind,
      name: name.trim(),
      description,
      status: kind === "Topics" || kind === "Utterances" ? "Draft" : "Under Exploration",
      topicId: "",
      intentIds: [],
      coverage: {},
      operationId,
    };
    this.repository.entities.push(entity);
    return entity;
  }
  update(
    entityId: string,
    changes: Partial<Pick<Entity, "topicId" | "intentIds" | "description">>,
  ) {
    this.check();
    const e = this.repository.entities.find((x) => x.id === entityId);
    if (!e) throw new Error("Entity not found.");
    if (
      changes.intentIds?.some(
        (i) => !this.repository.entities.some((x) => x.id === i && x.kind === "Intents"),
      )
    )
      throw new Error("Intent not found.");
    if (
      changes.topicId &&
      !this.repository.entities.some((x) => x.id === changes.topicId && x.kind === "Topics")
    )
      throw new Error("Topic not found.");
    Object.assign(e, changes);
    return e;
  }
  associate(intentId: string, skillId: string) {
    this.check();
    const intent = this.repository.entities.find((e) => e.id === intentId && e.kind === "Intents");
    const skill = this.repository.entities.find(
      (e) => e.id === skillId && e.kind === "Business Skills",
    );
    if (!intent || !skill) throw new Error("Intent or Business Skill not found.");
    skill.intentIds = [...new Set([...skill.intentIds, intent.id])];
  }
  lifecycle(entityId: string) {
    this.check();
    const e = this.repository.entities.find((x) => x.id === entityId);
    if (!e) throw new Error("Entity not found.");
    return e.status;
  }
  coverage(entityId: string) {
    this.check();
    return { ...this.repository.entities.find((x) => x.id === entityId)?.coverage };
  }
  beginDevelopment(entityId: string, connector: string) {
    this.check();
    const entity = this.repository.entities.find((e) => e.id === entityId);
    if (!entity) throw new Error("AI entity not found.");
    if (!connector.trim()) throw new Error("Implementation context required.");
    if (!["Intents", "Business Skills"].includes(entity.kind)) return;
    if (entity.coverage[connector] !== "Published")
      entity.coverage[connector] = "Under Development";
    if (entity.status !== "Published") entity.status = "Under Development";
  }
  explore(entityId: string, connector: string) {
    this.check();
    const entity = this.repository.entities.find((e) => e.id === entityId && e.kind === "Intents");
    if (!entity) throw new Error("Intent not found.");
    if (entity.coverage[connector] === "Published")
      throw new Error("Published implementations cannot be downgraded.");
    entity.coverage[connector] = "Under Exploration";
  }
}
export interface DevHarmonyService {
  applications(): string[];
  connectors(): string[];
  permissions(): string[];
  roles(): Record<string, string[]>;
  permits(roles: string[], permission: string): boolean;
}
// Illustrative role definitions referenced from the mock DevHarmony contract; Demand Studio
// does not hold its own authoritative permission system.
const roleDefinitions: Record<string, string[]> = {
  "Aurumi Personnel": [
    "experiment.run",
    "experiment.revise",
    "feedback.submit",
    "validation.business",
    "validation.data",
    "validation.technical",
    "context.validate",
    "catalogue.curate",
    "demand.consolidate",
  ],
  "Partner Administrator": ["partner.participants.manage", "partner.contribute"],
  Contributor: ["partner.contribute"],
  Tester: ["experiment.run", "feedback.submit"],
  "Domain Validator": ["validation.business", "feedback.submit"],
};
export const mockDevHarmony: DevHarmonyService = {
  applications: () => ["Aurumi CRM", "Aurumi Workforce", "Aurumi Community"],
  connectors: () => ["TallyPrime", "QuickBooks Online", "Xero", "Sage"],
  permissions: () => [
    "demand.read",
    "demand.triage",
    "program.manage",
    "discovery.explore",
    ...new Set(Object.values(roleDefinitions).flat()),
  ],
  roles: () => roleDefinitions,
  permits: (roles, permission) => roles.some((r) => roleDefinitions[r]?.includes(permission)),
};
export interface AuraFirehoseService {
  importSynthetic(): Submission[];
}
export const mockAuraFirehose: AuraFirehoseService = {
  importSynthetic: () =>
    [
      "Which invoices are overdue this week?",
      "Why is our cash balance lower than our profit?",
      "Which customers should we contact first?",
    ].map((q, i) =>
      makeSubmission(q, {
        source: "Aura unanswered question",
        sourceRef: `MOCK-AURA-${id("EVT")}-${i}`,
        programId: "PRG-001",
        connector: "QuickBooks Online",
      }),
    ),
};
export type { EvaluationService } from "./evaluation";
export type { ExperimentationService } from "./lab";
export function duplicates(name: string, entities: Entity[]) {
  const words: string[] = name.toLowerCase().match(/\w+/g) ?? [];
  return entities.filter((e) => {
    const other: string[] = e.name.toLowerCase().match(/\w+/g) ?? [];
    const overlap = words.filter((w) => other.includes(w)).length;
    return overlap / Math.max(1, Math.min(words.length, other.length)) >= 0.6;
  });
}
// RFC-style CSV parsing: quoted cells, commas, escaped quotes and line breaks.
export function parseCSV(text: string): { questions: string[]; errors: string[] } {
  const rows: string[][] = [];
  let row: string[] = [],
    cell = "",
    quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === '"') {
      if (quoted && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else quoted = !quoted;
    } else if (c === "," && !quoted) {
      row.push(cell);
      cell = "";
    } else if (c === "\n" && !quoted) {
      row.push(cell.replace(/\r$/, ""));
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell || row.length) {
    row.push(cell.replace(/\r$/, ""));
    rows.push(row);
  }
  if (quoted) return { questions: [], errors: ["Unclosed quoted value."] };
  const header = rows.shift() ?? [];
  const column = header.findIndex((c) =>
    ["question", "requirement", "original question"].includes(
      c
        .trim()
        .toLowerCase()
        .replace(/^\uFEFF/, ""),
    ),
  );
  if (column < 0)
    return { questions: [], errors: ["CSV must include a question or requirement column."] };
  const errors: string[] = [],
    questions: string[] = [];
  rows.forEach((r, i) => {
    if (r.every((c) => !c.trim())) return;
    const q = r[column];
    if (!q?.trim()) errors.push(`Row ${i + 2}: question is required.`);
    else questions.push(q);
  });
  return { questions, errors };
}
