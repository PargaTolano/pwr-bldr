import { useSyncExternalStore } from "react";

/** Below the `md` breakpoint, for the rare control that moves to another row rather than restyles. */
const QUERY = "(max-width: 767px)";

const subscribe = (listener: () => void) => {
  const media = window.matchMedia?.(QUERY);
  media?.addEventListener("change", listener);
  return () => media?.removeEventListener("change", listener);
};

export const useIsMobile = () =>
  useSyncExternalStore(subscribe, () => window.matchMedia?.(QUERY).matches ?? false);
