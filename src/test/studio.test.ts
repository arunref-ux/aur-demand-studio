import { describe, expect, it } from "vitest";
import { seed } from "@/lib/studio/seed";
import {
  makeSubmission,
  consolidate,
  linkSubmissions,
  metrics,
  demandStatuses,
} from "@/lib/studio/model";
import { MockAIStudioService, parseCSV } from "@/lib/studio/services";
describe("Phase 1 acceptance scenarios", () => {
  it("AC-01 preserves manual wording and source information", () => {
    const s = makeSubmission("  What does Example Ltd owe?  ", { sourceRef: "MANUAL-001" });
    expect(s.question).toBe("  What does Example Ltd owe?  ");
    expect(s.source).toBe("Manual submission");
    expect(s.sourceRef).toBe("MANUAL-001");
    expect(s.visibility).toBe("Internal");
  });
  it("AC-02 imports repeated questions as separate submission records", () => {
    const csv = parseCSV('question\n"Overdue, please?"\n"Overdue, please?"');
    expect(csv.errors).toEqual([]);
    const rows = csv.questions.map((q) => makeSubmission(q, { source: "Bulk import" }));
    expect(rows).toHaveLength(2);
    expect(rows[0]?.id).not.toBe(rows[1]?.id);
    expect(rows[0]?.question).toBe("Overdue, please?");
  });
  it("AC-03 consolidates evidence without deleting original records", () => {
    const { domain } = seed();
    const s1 = makeSubmission("Which invoices are overdue?");
    const s2 = makeSubmission("Show overdue invoices");
    domain.submissions.push(s1, s2);
    const result = consolidate(domain, [s1.id, s2.id], "Retrieve overdue invoices");
    expect(result.submissions).toHaveLength(50);
    expect(result.demands[0]?.submissionIds).toEqual([s1.id, s2.id]);
    expect(result.submissions.find((s) => s.id === s1.id)?.question).toBe(
      "Which invoices are overdue?",
    );
    expect(result.submissions.find((s) => s.id === s2.id)?.status).toBe("Linked to Demand");
  });
  it("AC-04 generates authoritative IDs and idempotent creation", () => {
    const { repository } = seed();
    const service = new MockAIStudioService(repository);
    const first = service.create("Intents", "New objective", "OP-A");
    const again = service.create("Intents", "New objective", "OP-A");
    expect(first.id).toMatch(/^INT-/);
    expect(first.id).toBe(again.id);
    expect(first.status).toBe("Under Exploration");
    expect(service.search("Intents")).toHaveLength(31);
  });
  it("AC-05 reuses the same intent reference across demands", () => {
    const { domain, repository } = seed();
    const service = new MockAIStudioService(repository);
    const intent = service.create("Intents", "Shared goal", "OP-B");
    for (const demand of domain.demands.slice(0, 2)) demand.entityIds.push(intent.id);
    expect(domain.demands[0]?.entityIds).toContain(intent.id);
    expect(domain.demands[1]?.entityIds).toContain(intent.id);
    expect(service.search("Intents", "Shared goal")).toHaveLength(1);
  });
  it("AC-06 creates an unmapped draft utterance", () => {
    const { repository } = seed();
    const service = new MockAIStudioService(repository);
    const utterance = service.create("Utterances", "What is our cash position?", "OP-C");
    expect(utterance.status).toBe("Draft");
    expect(utterance.intentIds).toEqual([]);
  });
  it("AC-07 maps and unmaps through the service while retaining ID", () => {
    const { repository } = seed();
    const service = new MockAIStudioService(repository);
    const u = service.create("Utterances", "Who owes us?", "OP-D");
    service.update(u.id, { intentIds: ["INT-008"] });
    expect(service.search("Utterances").find((e) => e.id === u.id)?.intentIds).toEqual(["INT-008"]);
    service.update(u.id, { intentIds: [] });
    expect(service.search("Utterances").find((e) => e.id === u.id)?.intentIds).toEqual([]);
  });
  it("AC-08 supports many-to-many business skills", () => {
    const { repository } = seed();
    const service = new MockAIStudioService(repository);
    const a = service.create("Business Skills", "Shared skill", "OP-E");
    const b = service.create("Business Skills", "Second skill", "OP-F");
    service.associate("INT-008", a.id);
    service.associate("INT-010", a.id);
    service.associate("INT-008", b.id);
    expect(a.intentIds).toEqual(["INT-008", "INT-010"]);
    expect(b.intentIds).toEqual(["INT-008"]);
  });
  it("AC-09 keeps published Tally and global lifecycle independent of QuickBooks exploration", () => {
    const { repository } = seed();
    const service = new MockAIStudioService(repository);
    service.explore("INT-008", "QuickBooks Online");
    expect(service.lifecycle("INT-008")).toBe("Published");
    expect(service.coverage("INT-008")["TallyPrime"]).toBe("Published");
    expect(service.coverage("INT-008")["QuickBooks Online"]).toBe("Under Exploration");
  });
  it("AC-10 references the same entity across programs", () => {
    const { domain } = seed();
    expect(domain.programs[0]?.entityIds).toContain("INT-008");
    expect(domain.programs[2]?.entityIds).toContain("INT-008");
    expect(domain.programs[0]?.entityIds).toContain("TOP-003");
    expect(domain.programs[2]?.entityIds).toContain("TOP-003");
  });
  it("AC-11 service unavailability creates no entity or false ID", () => {
    const { repository } = seed();
    repository.unavailable = true;
    const service = new MockAIStudioService(repository);
    const before = repository.entities.length;
    expect(() => service.create("Intents", "Unavailable goal", "OP-G")).toThrow("unavailable");
    expect(repository.entities).toHaveLength(before);
    expect(repository.entities.some((e) => e.operationId === "OP-G")).toBe(false);
  });
  it("AC-12 derives dashboard counts from actual mutable state", () => {
    const { domain, repository } = seed();
    const service = new MockAIStudioService(repository);
    expect(metrics(domain, service).new).toBe(26);
    const s = domain.submissions.find((s) => s.status === "New");
    if (!s) throw new Error("Expected new submission");
    s.status = "Under Review";
    expect(metrics(domain, service).new).toBe(25);
    expect(metrics(domain, service).triage).toBe(38);
  });
  it("defaults partner submissions to Partner Private", () => {
    expect(
      makeSubmission("Synthetic partner question", { source: "Partner submission" }).visibility,
    ).toBe("Partner Private");
  });
  it("blocks later-phase demand gates", () => {
    expect(demandStatuses).not.toContain("Validated");
    expect(demandStatuses).not.toContain("Graduated");
    expect(demandStatuses).not.toContain("Released");
  });
  it("prevents downgrading a published implementation", () => {
    const { repository } = seed();
    const service = new MockAIStudioService(repository);
    expect(() => service.explore("INT-008", "TallyPrime")).toThrow("cannot be downgraded");
    expect(service.coverage("INT-008")["TallyPrime"]).toBe("Published");
  });
  it("validates quoted CSV and malformed rows", () => {
    expect(parseCSV('question\n"A ""quoted"" question"').questions).toEqual([
      'A "quoted" question',
    ]);
    expect(parseCSV('question\n"unfinished').errors).toEqual(["Unclosed quoted value."]);
    expect(parseCSV("wrong\nhello").errors).toHaveLength(1);
  });
  it("keeps all 30 representative intents and five pilots", () => {
    const { domain, repository } = seed();
    expect(repository.entities.filter((e) => e.kind === "Intents")).toHaveLength(30);
    expect(repository.entities.filter((e) => e.kind === "Topics")).toHaveLength(10);
    expect(domain.demands.map((d) => d.id)).toEqual([
      "DEM-P01",
      "DEM-P02",
      "DEM-P03",
      "DEM-P04",
      "DEM-P05",
    ]);
    expect(domain.demands[4]?.classification).toBe("New Action or Workflow");
    expect(domain.demands[4]?.entityIds).toEqual([]);
  });
  it("links evidence to existing demand without replacing originals", () => {
    const { domain } = seed();
    const s = makeSubmission("Another overdue question");
    domain.submissions.push(s);
    const result = linkSubmissions(domain, [s.id], "DEM-P01");
    expect(result.demands.find((d) => d.id === "DEM-P01")?.submissionIds).toContain(s.id);
    expect(result.submissions.find((x) => x.id === s.id)?.question).toBe(
      "Another overdue question",
    );
  });
});
