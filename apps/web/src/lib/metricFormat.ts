import { type DistanceUnit, fromMeters, toMeters } from "@pwr-bldr/shared";

export { formatTime, parseTime } from "@pwr-bldr/shared";

/** A distance in the viewer's unit, at most two decimals, trailing zeros dropped (004 FR-004). */
export function formatDistance(meters: number, unit: DistanceUnit): string {
  return String(Number(fromMeters(meters, unit).toFixed(2)));
}

/** Reads a distance typed in the viewer's unit and returns meters. */
export function parseDistance(text: string, unit: DistanceUnit): { m: number } | { error: string } {
  const input = text.trim();
  const value = Number(input);
  if (input === "" || !Number.isFinite(value)) return { error: "Enter a number." };
  if (value < 0) return { error: "Distance cannot be negative." };
  if (Math.abs(value * 100 - Math.round(value * 100)) > 1e-9) return { error: "Use at most 2 decimals." };
  return { m: toMeters(value, unit) };
}

/** Power is whole watts (004 FR-003). */
export const formatPower = (watts: number): string => `${watts} W`;
