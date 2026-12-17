import {
  type DisplayPreferences,
  defaultUnits,
  displayPreferences,
  type DistanceUnit,
  type RoundingStep,
  type UnitSystem,
  type WeightUnit,
} from "@pwr-bldr/shared";
import { useCallback, useSyncExternalStore } from "react";
import { useMe } from "../api/auth";

/**
 * A viewer's display choices, kept on this device only and never sent to the server (004 FR-009,
 * FR-027). One object per account, so accounts on one device keep separate choices.
 */

const EMPTY: DisplayPreferences = { rounding: {} };
const keyFor = (userId: string) => `pwr-bldr:display:${userId}`;

/** What each account currently holds, so reads return the same object until something changes. */
const current = new Map<string, DisplayPreferences>();
const listeners = new Set<() => void>();
const notify = () => listeners.forEach((listener) => listener());

/** Reads the stored choices. Unreadable or invalid data is replaced by the defaults, silently. */
function load(userId: string): DisplayPreferences {
  const cached = current.get(keyFor(userId));
  if (cached) return cached;
  let prefs = EMPTY;
  try {
    const raw = window.localStorage.getItem(keyFor(userId));
    if (raw) {
      const parsed = displayPreferences.safeParse(JSON.parse(raw));
      if (parsed.success) prefs = parsed.data;
    }
  } catch {
    // Storage is blocked or the data is not JSON: the defaults apply for this visit.
  }
  current.set(keyFor(userId), prefs);
  return prefs;
}

/** Keeps the choice for this visit, and stores it when the device allows. */
function save(userId: string, prefs: DisplayPreferences) {
  current.set(keyFor(userId), prefs);
  try {
    window.localStorage.setItem(keyFor(userId), JSON.stringify(prefs));
  } catch {
    // Storage is full or blocked: the choice still applies until the page reloads.
  }
  notify();
}

// Another tab changed the choices: forget what this tab cached and read again.
if (typeof window !== "undefined") {
  window.addEventListener("storage", (event) => {
    if (event.key?.startsWith("pwr-bldr:display:")) {
      current.clear();
      notify();
    }
  });
}

/** The viewer's choices, and functions to change them. */
export function useDisplayPreferences() {
  const { data: user } = useMe();
  const userId = user?.id ?? "";
  const subscribe = useCallback((listener: () => void) => {
    listeners.add(listener);
    return () => listeners.delete(listener);
  }, []);
  const prefs = useSyncExternalStore(
    subscribe,
    () => (userId ? load(userId) : EMPTY),
    () => EMPTY,
  );
  const update = useCallback(
    (change: (prefs: DisplayPreferences) => DisplayPreferences) => {
      if (userId) save(userId, change(load(userId)));
    },
    [userId],
  );

  return {
    prefs,
    setWeightUnit: (weightUnit: WeightUnit) => update((p) => ({ ...p, weightUnit })),
    setDistanceUnit: (distanceUnit: DistanceUnit) => update((p) => ({ ...p, distanceUnit })),
    /** `null` removes the block's rounding, which is then None. */
    setRounding: (blockId: string, step: RoundingStep | null) =>
      update((p) => {
        const rounding = { ...p.rounding };
        if (step === null) delete rounding[blockId];
        else rounding[blockId] = step;
        return { ...p, rounding };
      }),
  };
}

/** The units a viewer sees: their own choice, else the program's default (004 FR-010). */
export function useUnits(unitSystem: UnitSystem) {
  const { prefs } = useDisplayPreferences();
  const defaults = defaultUnits(unitSystem);
  return {
    weight: prefs.weightUnit ?? defaults.weight,
    distance: prefs.distanceUnit ?? defaults.distance,
  };
}
