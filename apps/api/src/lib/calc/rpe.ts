import { estimateRepsAtWeight } from "@finegym/fitness-calc";

/** RPE = 10 - reps in reserve, clamped to 1..10 (research R3). */
export function computeRpe(oneRepMax: number, weight: number, reps: number): number {
  const maxReps = weight >= oneRepMax ? 1 : estimateRepsAtWeight(oneRepMax, weight);
  const rpe = Math.round(10 - (maxReps - reps));
  return Math.min(10, Math.max(1, rpe));
}
