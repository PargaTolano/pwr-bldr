import { createContext, useContext } from "react";

/**
 * Computed RPE for weights as this viewer sees them, keyed by calcKey (004 FR-032). Empty unless the
 * viewer has rounding on, in which case the page fills it from the server's calculation.
 */
export const RoundedRpeContext = createContext<ReadonlyMap<string, number | null>>(new Map());
export const useRoundedRpe = () => useContext(RoundedRpeContext);
