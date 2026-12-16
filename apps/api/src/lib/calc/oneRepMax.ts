import { calculateAllFormulas } from "@finegym/fitness-calc";
import { round1 } from "./round";

/** Mean of the seven published formulas, for 1 to 20 reps (research R1). */
export function estimateOneRepMax(weight: number, reps: number) {
  if (!(weight > 0) || !Number.isInteger(reps) || reps < 1 || reps > 20) {
    throw new RangeError("Expected a positive weight and 1 to 20 reps.");
  }
  const formulas: Record<string, number> = { ...calculateAllFormulas(weight, reps) };
  const values = Object.values(formulas);
  return {
    oneRepMax: round1(values.reduce((sum, value) => sum + value, 0) / values.length),
    formulas,
  };
}
