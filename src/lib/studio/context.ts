import { createContext } from "react";
import type { AIStudioService } from "./services";
import type { Domain } from "./model";
export interface StudioContextValue {
  domain: Domain;
  unavailable: boolean;
  setDomain: (domain: Domain) => void;
  ai: AIStudioService;
  operate: (operation: (service: AIStudioService) => void) => void;
  setUnavailable: (value: boolean) => void;
  storageError: string;
}
// Kept in its own module so hot reloads of the provider do not recreate the context.
export const StudioContext = createContext<StudioContextValue | null>(null);
