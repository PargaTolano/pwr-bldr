import { round1 } from "./round";
import { computeRpe } from "./rpe";
import { workingWeight } from "./workingWeight";

export interface RowInputs {
  oneRepMax?: number;
  /** Which linked value was typed; "none" when the block does not link them. */
  anchor: "percentage" | "weight" | "none";
  percentage?: number;
  weight?: number;
  reps?: number;
  rpeMode: "computed" | "manual" | "none";
}

export interface RowResults {
  weight?: number | null;
  percentage?: number | null;
  missingOneRepMax?: boolean;
  rpe?: number | null;
}

export function computeRow(input: RowInputs): RowResults {
  const { oneRepMax, percentage, reps } = input;
  const result: RowResults = {};
  let weight = input.weight;
  const fromPercentage = input.anchor === "percentage" && percentage !== undefined;
  const fromWeight = input.anchor === "weight" && weight !== undefined;
  if (fromPercentage) {
    result.weight = oneRepMax ? workingWeight(oneRepMax, percentage) : null;
    weight = result.weight ?? undefined;
  } else if (fromWeight) {
    // Weight and 1RM share the program's unit (R-11), so the ratio needs no conversion.
    // A percentage must be above 0, so a weight that rounds to 0% has none.
    const ratio = oneRepMax ? round1((weight! / oneRepMax) * 100) : 0;
    result.percentage = ratio > 0 ? ratio : null;
  }
  if (input.rpeMode === "computed") {
    result.rpe = oneRepMax && weight && reps ? computeRpe(oneRepMax, weight, reps) : null;
  }
  if (!oneRepMax && (fromPercentage || fromWeight || input.rpeMode === "computed")) {
    result.missingOneRepMax = true;
  }
  return result;
}
