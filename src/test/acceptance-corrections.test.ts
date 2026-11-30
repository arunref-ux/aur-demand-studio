import { describe, expect, it, vi } from "vitest";
import { metrics } from "@/lib/studio/model";
import { seed } from "@/lib/studio/seed";
import { MockAIStudioService } from "@/lib/studio/services";

describe("Targeted Phase 1 acceptance corrections", () => {
  it("P1-01 retrieves discovery counts through AIStudioService", () => {
    const { domain, repository } = seed();
    const service = new MockAIStudioService(repository);
    const search = vi.spyOn(service, "search");
    const result = metrics(domain, service);
    expect(search.mock.calls).toEqual([["Utterances"], ["Intents"]]);
    expect(result.unmapped).toBe(6);
    expect(result.intents).toBe(23);
    service.update("UTT-013", { intentIds: ["INT-008"] });
    expect(metrics(domain, service).unmapped).toBe(5);
  });

  it("P1-01 does not turn unavailable discovery counts into zero", () => {
    const { domain, repository } = seed();
    repository.unavailable = true;
    const result = metrics(domain, new MockAIStudioService(repository));
    expect(result.unmapped).toBeNull();
    expect(result.intents).toBeNull();
    expect(result.serviceError).toContain("Mock AI Studio is unavailable");
    expect(result.new).toBe(26);
    expect(result.demands).toBe(5);
  });

  it("P1-02 explores seeded INT-012 without changing its ID, lifecycle or published Tally support", () => {
    const { repository } = seed();
    const service = new MockAIStudioService(repository);
    const demo = service.search("Intents").find((e) => e.id === "INT-012");
    expect(demo?.status).toBe("Published");
    expect(service.coverage("INT-012")["TallyPrime"]).toBe("Published");
    expect(service.coverage("INT-012")["QuickBooks Online"]).toBe("Not Started");
    service.explore("INT-012", "QuickBooks Online");
    expect(service.coverage("INT-012")["QuickBooks Online"]).toBe("Under Exploration");
    expect(service.coverage("INT-012")["TallyPrime"]).toBe("Published");
    expect(service.lifecycle("INT-012")).toBe("Published");
    expect(service.search("Intents").find((e) => e.name === demo?.name)?.id).toBe("INT-012");
    expect(service.coverage("INT-008")["QuickBooks Online"]).toBe("Under Exploration");
    expect(service.lifecycle("INT-008")).toBe("Published");
  });

  it("P1-02 upgrades existing browser references once without resetting explored demos", () => {
    const { repository } = seed();
    delete repository.connectorDemoVersion;
    const demo = repository.entities.find((e) => e.id === "INT-012");
    if (!demo) throw new Error("Expected seeded INT-012");
    demo.status = "Under Development";
    demo.coverage["TallyPrime"] = "Under Development";
    demo.coverage["QuickBooks Online"] = "Under Exploration";
    const restored = MockAIStudioService.restoreReference(repository);
    const service = new MockAIStudioService(restored);
    expect(service.coverage("INT-012")["QuickBooks Online"]).toBe("Not Started");
    service.explore("INT-012", "QuickBooks Online");
    MockAIStudioService.restoreReference(restored);
    expect(service.coverage("INT-012")["QuickBooks Online"]).toBe("Under Exploration");
    expect(service.lifecycle("INT-012")).toBe("Published");
  });
});
