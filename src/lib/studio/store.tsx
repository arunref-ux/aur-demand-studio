import { useContext, useEffect, useState, type ReactNode } from "react";
import { seed } from "./seed";
import { MockAIStudioService, type AIStudioService } from "./services";
import type { Domain, Repository } from "./model";
import { StudioContext as Context } from "./context";
import { identity, restoreLab, seedLab, withPhase2Domain, type Lab } from "./lab";
interface State {
  domain: Domain;
  repository: Repository;
  lab: Lab;
}
function initial(): State {
  const s = seed();
  const domain = withPhase2Domain(s.domain);
  return { domain, repository: s.repository, lab: seedLab(domain) };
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
      if (savedDomain || savedRepository || savedLab) {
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
        setState({
          domain: restored,
          repository: MockAIStudioService.restoreReference(repository),
          lab: savedLab ? restoreLab(JSON.parse(savedLab) as Lab) : seedLab(restored),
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
    } catch {
      setStorageError("Changes cannot be saved in this browser. Keep this page open.");
    }
  }, [ready, restoreFailed, state]);
  function operate(operation: (service: AIStudioService) => void) {
    const repository = structuredClone(state.repository);
    operation(new MockAIStudioService(repository));
    setState((s) => ({ ...s, repository }));
  }
  function transact<T>(change: (draft: { lab: Lab; domain: Domain }) => T): T {
    const draft = { lab: structuredClone(state.lab), domain: structuredClone(state.domain) };
    const result = change(draft);
    setState((s) => ({ ...s, lab: draft.lab, domain: draft.domain }));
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
