import { computeRpe } from "./rpe";
import { workingWeight } from "./workingWeight";

export interface RowInputs {
  oneRepMax?: number;
  /** Set only when the weight is bound to a percentage. */
  percentage?: number;
  weight?: number;
  reps?: number;
  rpeMode: "computed" | "manual" | "none";
}

export interface RowResults {
  weight?: number | null;
  missingOneRepMax?: boolean;
  rpe?: number | null;
}

export function computeRow(input: RowInputs): RowResults {
  const { oneRepMax, percentage, reps } = input;
  const result: RowResults = {};
  let weight = input.weight;
  if (percentage !== undefined) {
    result.weight = oneRepMax ? workingWeight(oneRepMax, percentage) : null;
    weight = result.weight ?? undefined;
  }
  if (input.rpeMode === "computed") {
    result.rpe = oneRepMax && weight && reps ? computeRpe(oneRepMax, weight, reps) : null;
  }
  if (!oneRepMax && (percentage !== undefined || input.rpeMode === "computed")) {
    result.missingOneRepMax = true;
  }
  return result;
}
