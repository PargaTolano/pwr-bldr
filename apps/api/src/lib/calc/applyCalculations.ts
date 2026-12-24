import { type Block, type Cell, type ExerciseSet, linkAnchor, type Program } from "@pwr-bldr/shared";
import { computeRow } from "./computeRow";

/** Returns a copy of the program with every bound weight and computed RPE recalculated. */
export function applyCalculations(program: Program): Program {
  // A lift listed without a 1RM counts as having none.
  const maxes = new Map(
    program.oneRepMaxes.flatMap((orm) => (orm.value === null ? [] : [[orm.exerciseId, orm.value] as const])),
  );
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
  const percentage = column("PERCENTAGE");
  const reps = column("REPS");
  const rpe = column("RPE");

  const calculate = (set: ExerciseSet, oneRepMax?: number): ExerciseSet => {
    const values: Record<string, Cell> = { ...set.values };
    const number = (id?: string) => (id ? (values[id]?.value ?? undefined) : undefined);
    const anchor = linkAnchor(block, set);
    const rpeCell = rpe ? values[rpe.clientId] : undefined;
    const result = computeRow({
      oneRepMax,
      anchor,
      percentage: number(percentage?.clientId),
      weight: number(weight?.clientId),
      reps: number(reps?.clientId),
      rpeMode: rpeCell?.source === "computed" ? "computed" : "none",
    });
    const missing = result.missingOneRepMax ? { missingOneRepMax: true } : {};

    const keepTyped = (id: string) => {
      const value = number(id);
      if (value === undefined) delete values[id];
      else values[id] = { value, source: "manual" };
    };
    const derive = (id: string, value: number | null) => {
      // Without a 1RM, a value typed earlier is kept rather than emptied.
      if (value === null && values[id]?.source !== "computed" && number(id) !== undefined) {
        keepTyped(id);
      } else values[id] = { value, source: "computed", ...missing };
    };

    if (anchor === "percentage") {
      keepTyped(percentage!.clientId);
      derive(weight!.clientId, result.weight ?? null);
    } else if (anchor === "weight") {
      keepTyped(weight!.clientId);
      derive(percentage!.clientId, result.percentage ?? null);
    } else if (weight && values[weight.clientId]) {
      // Without a percentage column the weight is whatever the user typed.
      if (!percentage || values[weight.clientId]!.source !== "computed") keepTyped(weight.clientId);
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
