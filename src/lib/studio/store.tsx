import { useContext, useEffect, useState, type ReactNode } from "react";
import { seed } from "./seed";
import { MockAIStudioService, type AIStudioService } from "./services";
import type { Domain, Repository } from "./model";
import { StudioContext as Context } from "./context";
import { identity, restoreLab, seedLab, withPhase2Domain, type Lab } from "./lab";
import { MockEvaluationService, seedEvaluation, type EvaluationRepository } from "./evaluation";
import {
  MockHandoffService,
  initialPhase3,
  initialEngineering,
  type Phase3,
  type EngineeringRepository,
} from "./graduation";
interface State {
  domain: Domain;
  repository: Repository;
  lab: Lab;
  phase3: Phase3;
  evaluationRepository: EvaluationRepository;
  engineeringRepository: EngineeringRepository;
}
function initial(): State {
  const s = seed();
  const domain = withPhase2Domain(s.domain);
  return {
    domain,
    repository: s.repository,
    lab: seedLab(domain),
    phase3: initialPhase3(),
    evaluationRepository: seedEvaluation(seedLab(domain)),
    engineeringRepository: initialEngineering(),
  };
}
export function StudioProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(initial);
  const [ready, setReady] = useState(false);
  const [restoreFailed, setRestoreFailed] = useState(false);
  const [storageError, setStorageError] = useState("");
  useEffect(() => {
    try {
      const savedDomain = localStorage.getItem("aurumi-demand-domain-v1");
      const savedRepository = localStorage.getItem("aurumi-external-ai-mock-v1");
      const savedLab = localStorage.getItem("aurumi-phase2-lab-v1");
      const savedPhase3 = localStorage.getItem("aurumi-phase3-v1");
      const savedEvaluation = localStorage.getItem("aurumi-evaluation-mock-v1");
      const savedEngineering = localStorage.getItem("aurumi-engineering-mock-v1");
      if (
        savedDomain ||
        savedRepository ||
        savedLab ||
        savedPhase3 ||
        savedEvaluation ||
        savedEngineering
      ) {
        const defaults = seed();
        const domain = savedDomain ? (JSON.parse(savedDomain) as Domain) : defaults.domain;
        const repository = savedRepository
          ? (JSON.parse(savedRepository) as Repository)
          : defaults.repository;
        if (
          !Array.isArray(domain.submissions) ||
          !Array.isArray(domain.programs) ||
          !Array.isArray(domain.demands) ||
          !Array.isArray(repository.entities)
        ) {
          throw new Error("Invalid saved workspace records.");
        }
        const restored = withPhase2Domain({
          ...domain,
          programs: domain.programs.map((p) => ({
            ...p,
            history: p.history ?? [`Program created ${p.created}.`],
          })),
        });
        const phase3 = savedPhase3 ? (JSON.parse(savedPhase3) as Phase3) : initialPhase3();
        const evaluationRepository = savedEvaluation
          ? (JSON.parse(savedEvaluation) as EvaluationRepository)
          : seedEvaluation(savedLab ? restoreLab(JSON.parse(savedLab) as Lab) : seedLab(restored));
        const engineeringRepository = savedEngineering
          ? (JSON.parse(savedEngineering) as EngineeringRepository)
          : initialEngineering();
        if (
          phase3.version !== 1 ||
          !Array.isArray(phase3.handoffs) ||
          !Array.isArray(phase3.caseRefs) ||
          evaluationRepository.version !== 1 ||
          !Array.isArray(evaluationRepository.cases) ||
          !Array.isArray(evaluationRepository.datasets) ||
          !Array.isArray(engineeringRepository.requests)
        )
          throw new Error("Invalid saved Phase 3 references.");
        setState({
          domain: restored,
          repository: MockAIStudioService.restoreReference(repository),
          lab: savedLab ? restoreLab(JSON.parse(savedLab) as Lab) : seedLab(restored),
          phase3,
          evaluationRepository,
          engineeringRepository,
        });
      }
    } catch {
      setRestoreFailed(true);
      setStorageError("Browser storage could not be restored. Saved records were left unchanged.");
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready || restoreFailed) return;
    try {
      localStorage.setItem("aurumi-demand-domain-v1", JSON.stringify(state.domain));
      localStorage.setItem("aurumi-external-ai-mock-v1", JSON.stringify(state.repository));
      localStorage.setItem("aurumi-phase2-lab-v1", JSON.stringify(state.lab));
      localStorage.setItem("aurumi-phase3-v1", JSON.stringify(state.phase3));
      localStorage.setItem("aurumi-evaluation-mock-v1", JSON.stringify(state.evaluationRepository));
      localStorage.setItem(
        "aurumi-engineering-mock-v1",
        JSON.stringify(state.engineeringRepository),
      );
    } catch {
      setStorageError("Changes cannot be saved in this browser. Keep this page open.");
    }
  }, [ready, restoreFailed, state]);
  function operate(operation: (service: AIStudioService) => void) {
    const repository = structuredClone(state.repository);
    operation(new MockAIStudioService(repository));
    setState((s) => ({ ...s, repository }));
  }
  function transact<T>(
    change: (draft: {
      lab: Lab;
      domain: Domain;
      phase3: Phase3;
      evaluation: MockEvaluationService;
      ai: AIStudioService;
      handoff: MockHandoffService;
    }) => T,
  ): T {
    const draft = structuredClone(state);
    const result = change({
      lab: draft.lab,
      domain: draft.domain,
      phase3: draft.phase3,
      evaluation: new MockEvaluationService(draft.evaluationRepository),
      ai: new MockAIStudioService(draft.repository),
      handoff: new MockHandoffService(draft.engineeringRepository),
    });
    setState(draft);
    return result;
  }
  return (
    <Context.Provider
      value={{
        domain: state.domain,
        unavailable: state.repository.unavailable,
        ai: new MockAIStudioService(structuredClone(state.repository)),
        operate,
        setDomain: (domain) => setState((s) => ({ ...s, domain })),
        setUnavailable: (unavailable) =>
          setState((s) => ({ ...s, repository: { ...s.repository, unavailable } })),
        storageError,
        lab: state.lab,
        phase3: state.phase3,
        evaluation: new MockEvaluationService(structuredClone(state.evaluationRepository)),
        evaluationUnavailable: state.evaluationRepository.unavailable,
        engineeringUnavailable: state.engineeringRepository.unavailable,
        setEvaluationUnavailable: (unavailable) =>
          setState((s) => ({
            ...s,
            evaluationRepository: { ...s.evaluationRepository, unavailable },
          })),
        setEngineeringUnavailable: (unavailable) =>
          setState((s) => ({
            ...s,
            engineeringRepository: { ...s.engineeringRepository, unavailable },
          })),
        identity: identity(state.lab.identityId),
        setIdentityId: (identityId) => setState((s) => ({ ...s, lab: { ...s.lab, identityId } })),
        transact,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useStudio() {
  const value = useContext(Context);
  if (!value) throw new Error("Studio provider is required.");
  return value;
}
