import { createContext, useContext } from "react";

/** Per-visit collapsed state from ProgramDetail (useCollapsed). Without a provider every section is open. */
export interface CollapseState {
  isOpen: (id: string) => boolean;
  toggle: (id: string) => void;
}

export const CollapseContext = createContext<CollapseState | null>(null);

/** The open state and toggle for one section id. */
export function useSection(id: string): { open: boolean; toggle: () => void } {
  const state = useContext(CollapseContext);
  return { open: state ? state.isOpen(id) : true, toggle: () => state?.toggle(id) };
}
