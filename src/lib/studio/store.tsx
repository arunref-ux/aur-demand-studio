import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { seed } from "./seed";
import { MockAIStudioService, type AIStudioService } from "./services";
import type { Domain, Repository } from "./model";
interface State {
  domain: Domain;
  repository: Repository;
}
interface StudioContext {
  domain: Domain;
  unavailable: boolean;
  setDomain: (domain: Domain) => void;
  ai: AIStudioService;
  operate: (operation: (service: AIStudioService) => void) => void;
  setUnavailable: (value: boolean) => void;
  storageError: string;
}
const Context = createContext<StudioContext | null>(null);
export function StudioProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>(seed);
  const [ready, setReady] = useState(false);
  const [storageError, setStorageError] = useState("");
  useEffect(() => {
    try {
      const raw = localStorage.getItem("aurumi-demand-domain-v1");
      const ai = localStorage.getItem("aurumi-external-ai-mock-v1");
      if (raw && ai) {
        const domain = JSON.parse(raw) as Domain;
        const repository = JSON.parse(ai) as Repository;
        if (
          Array.isArray(domain.submissions) &&
          Array.isArray(domain.programs) &&
          Array.isArray(domain.demands) &&
          Array.isArray(repository.entities)
        )
          setState({
            domain: {
              ...domain,
              programs: domain.programs.map((p) => ({
                ...p,
                history: p.history ?? [`Program created ${p.created}.`],
              })),
            },
            repository: MockAIStudioService.restoreReference(repository),
          });
      }
    } catch {
      setStorageError("Browser storage could not be restored. Synthetic seed data is shown.");
    }
    setReady(true);
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      localStorage.setItem("aurumi-demand-domain-v1", JSON.stringify(state.domain));
      localStorage.setItem("aurumi-external-ai-mock-v1", JSON.stringify(state.repository));
    } catch {
      setStorageError("Changes cannot be saved in this browser. Keep this page open.");
    }
  }, [ready, state]);
  function operate(operation: (service: AIStudioService) => void) {
    const repository = structuredClone(state.repository);
    operation(new MockAIStudioService(repository));
    setState((s) => ({ ...s, repository }));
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
