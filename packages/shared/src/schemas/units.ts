import {
  cmToInches,
  inchesToCm,
  kgToLbs,
  lbsToKg,
} from "@finegym/fitness-calc";
import { z } from "zod";
import type { UnitSystem } from "./program";

/**
 * Units are a per-viewer choice. Values are stored in the metric system (004 research R1): weights
 * in kg, distances in meters. This module is the only place where values cross unit systems.
 *
 * The library rounds each result to 2 decimals. Every call here scales its input by 100 and divides
 * the result by 100, so the result keeps 4 decimals and a converted value reads back exactly.
 */

export const WEIGHT_UNITS = ["kg", "lbs"] as const;
export const weightUnitSchema = z.enum(WEIGHT_UNITS);
export type WeightUnit = z.infer<typeof weightUnitSchema>;

export const DISTANCE_UNITS = ["m", "yd", "ft", "in"] as const;
export const distanceUnitSchema = z.enum(DISTANCE_UNITS);
export type DistanceUnit = z.infer<typeof distanceUnitSchema>;

export const ROUNDING_STEPS = [1, 1.5, 2, 2.5, 5] as const;
export const roundingStep = z.union(ROUNDING_STEPS.map((step) => z.literal(step)));
export type RoundingStep = z.infer<typeof roundingStep>;

const precise = (value: number): number => Math.round(value * 10_000) / 10_000;

/** A weight entered in `unit`, as kilograms. */
export function toKg(value: number, unit: WeightUnit): number {
  if (unit === "kg") return value;
  return precise(lbsToKg(value * 100) / 100);
}

/** A weight stored in kilograms, shown in `unit`. */
export function fromKg(kg: number, unit: WeightUnit): number {
  if (unit === "kg") return kg;
  return precise(kgToLbs(kg * 100) / 100);
}

const INCHES_PER: Record<Exclude<DistanceUnit, "m">, number> = { in: 1, ft: 12, yd: 36 };

/** A distance entered in `unit`, as meters. */
export function toMeters(value: number, unit: DistanceUnit): number {
  if (unit === "m") return value;
  const inches = value * INCHES_PER[unit];
  return precise(inchesToCm(inches * 100) / 10_000);
}

/** A distance stored in meters, shown in `unit`. */
export function fromMeters(meters: number, unit: DistanceUnit): number {
  if (unit === "m") return meters;
  const inches = cmToInches(meters * 10_000) / 100;
  return precise(inches / INCHES_PER[unit]);
}

/** Rounds to the nearest multiple of `step`; exact ties round up (004 FR-028 to FR-029). */
export function roundToStep(value: number, step: number): number {
  return precise(Math.floor(value / step + 0.5 + 1e-9) * step);
}

/** The display units a program uses until a viewer chooses otherwise (004 FR-010). */
export function defaultUnits(system: UnitSystem): { weight: WeightUnit; distance: DistanceUnit } {
  return system === "METRIC" ? { weight: "kg", distance: "m" } : { weight: "lbs", distance: "yd" };
}

/** A viewer's display choices, kept on their device only (004 research R6). */
export const displayPreferences = z.object({
  weightUnit: weightUnitSchema.optional(),
  distanceUnit: distanceUnitSchema.optional(),
  rounding: z.record(z.uuid(), roundingStep).default({}),
});
export type DisplayPreferences = z.infer<typeof displayPreferences>;

