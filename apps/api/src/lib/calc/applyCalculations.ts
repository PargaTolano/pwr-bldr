import type { Block, Cell, ExerciseSet, Program } from "@pwr-bldr/shared";
import { computeRow } from "./computeRow";

/** Returns a copy of the program with every bound weight and computed RPE recalculated. */
export function applyCalculations(program: Program): Program {
  const maxes = new Map(program.oneRepMaxes.map((orm) => [orm.exerciseId, orm.value]));
  return {
    ...program,
    weeks: program.weeks.map((week) => ({
      ...week,
      days: week.days.map((day) => ({
        ...day,
        blocks: day.blocks.map((block) => calculateBlock(block, maxes)),
      })),
    })),
  };
}

function calculateBlock(block: Block, maxes: Map<string, number>): Block {
  const column = (type: string) => block.columns.find((c) => c.type === type);
  const weight = column("WEIGHT");
  const reps = column("REPS");
  const rpe = column("RPE");
  const boundTo = weight?.boundPercentageColumnClientId;

  const calculate = (set: ExerciseSet, oneRepMax?: number): ExerciseSet => {
    const values: Record<string, Cell> = { ...set.values };
    const percentage = boundTo ? (values[boundTo]?.value ?? undefined) : undefined;
    const weightCell = weight ? values[weight.clientId] : undefined;
    const rpeCell = rpe ? values[rpe.clientId] : undefined;
    const result = computeRow({
      oneRepMax,
      percentage,
      weight: weightCell?.value ?? undefined,
      reps: reps ? (values[reps.clientId]?.value ?? undefined) : undefined,
      rpeMode: rpeCell?.source === "computed" ? "computed" : "none",
    });
    const missing = result.missingOneRepMax ? { missingOneRepMax: true } : {};

    if (weight) {
      if (percentage !== undefined) {
        values[weight.clientId] = { value: result.weight ?? null, source: "computed", ...missing };
      } else if (weightCell) {
        // Without a bound percentage the weight is whatever the user typed.
        if (weightCell.value === null) delete values[weight.clientId];
        else values[weight.clientId] = { value: weightCell.value, source: "manual" };
      }
    }
    if (rpe && rpeCell) {
      values[rpe.clientId] =
        rpeCell.source === "computed"
          ? { value: result.rpe ?? null, source: "computed", ...missing }
          : { value: rpeCell.value, source: "manual" };
    }
    return { ...set, values };
  };

  return {
    ...block,
    exercises: block.exercises.map((exercise) => ({
      ...exercise,
      sets: exercise.sets.map((set) => calculate(set, maxes.get(exercise.exerciseId))),
    })),
  };
}
