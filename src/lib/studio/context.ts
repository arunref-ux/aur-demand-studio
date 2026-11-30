import { createContext } from "react";
import type { AIStudioService } from "./services";
import type { Domain } from "./model";
import type { Identity, Lab } from "./lab";
export interface StudioContextValue {
  domain: Domain;
  unavailable: boolean;
  setDomain: (domain: Domain) => void;
  ai: AIStudioService;
  operate: (operation: (service: AIStudioService) => void) => void;
  setUnavailable: (value: boolean) => void;
  storageError: string;
  lab: Lab;
  identity: Identity;
  setIdentityId: (id: string) => void;
  /** Applies a change to cloned lab and domain state; throws without saving on failure. */
  transact: <T>(change: (draft: { lab: Lab; domain: Domain }) => T) => T;
}
// Kept in its own module so hot reloads of the provider do not recreate the context.
export const StudioContext = createContext<StudioContextValue | null>(null);
