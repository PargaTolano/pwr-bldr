import { fromKg, roundToStep, toKg, type WeightUnit } from "@pwr-bldr/shared";

/** At most two decimals, trailing zeros dropped (004 research R3). */
const plain = (value: number, decimals: number) => String(Number(value.toFixed(decimals)));

/**
 * A stored weight in kg, shown in the viewer's unit. Computed weights show one decimal, typed ones
 * two at most (002, 004 research R3).
 */
export function formatWeight(kg: number, unit: WeightUnit, computed: boolean): string {
  return plain(fromKg(kg, unit), computed ? 1 : 2);
}

export interface DisplayedWeight {
  /** What the viewer sees. */
  text: string;
  /** The value without rounding, to show on hover and focus (004 FR-030a). */
  exact: string;
  /** True when the shown value differs from the stored one. */
  rounded: boolean;
}

/** A weight as one viewer sees it: rounded to their increment when they chose one (004 FR-028). */
export function displayWeight(
  kg: number,
  unit: WeightUnit,
  computed: boolean,
  step?: number,
): DisplayedWeight {
  const exact = formatWeight(kg, unit, computed);
  if (step === undefined) return { text: exact, exact, rounded: false };
  const text = plain(roundToStep(fromKg(kg, unit), step), 2);
  return { text, exact, rounded: text !== exact };
}

/**
 * Reads a weight the viewer typed in their unit and returns kg (004 FR-029). With a rounding step,
 * the weight is rounded in that unit before it is stored.
 */
export function parseWeight(
  text: string,
  unit: WeightUnit,
  step?: number,
): { kg: number } | { error: string } {
  const input = text.trim();
  const value = Number(input);
  if (input === "" || !Number.isFinite(value)) return { error: "Enter a number." };
  if (value < 0) return { error: "Weight cannot be negative." };
  if (step === undefined && Math.abs(value * 100 - Math.round(value * 100)) > 1e-9) {
    return { error: "Use at most 2 decimals." };
  }
  const shown = step === undefined ? value : roundToStep(value, step);
  return { kg: toKg(shown, unit) };
}
