import { createContext, type MutableRefObject, useContext } from "react";

/** Set while there is an unsaved draft. A ref, so navigation reads the latest value. */
export const UnsavedContext = createContext<MutableRefObject<boolean>>({ current: false });
export const useUnsaved = () => useContext(UnsavedContext);
