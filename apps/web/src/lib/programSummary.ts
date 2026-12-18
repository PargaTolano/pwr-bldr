import type { Block, BlockExercise, Column, ColumnType, Day, ExerciseSet, Week, WeightUnit } from "@pwr-bldr/shared";
import { displayWeight } from "./weightDisplay";

/** Progress over a set of sets: Completed sets out of all of them (data-model §5, FR-019a). */
export interface Progress {
  done: number;
  total: number;
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** Completed sets out of every set in the scope. Rest days contribute nothing. */
export function progress(sets: ExerciseSet[]): Progress {
  return { done: sets.filter((s) => s.status === "COMPLETED").length, total: sets.length };
}

/** The Completed style only when every set is Completed (and there is at least one). */
export function progressTone(p: Progress): "success" | "neutral" {
  return p.total > 0 && p.done === p.total ? "success" : "neutral";
}

const daySets = (day: Day): ExerciseSet[] =>
  day.type === "REST" ? [] : day.blocks.flatMap((block) => block.exercises.flatMap((ex) => ex.sets));

/** Progress over every training-day set in a week. */
export function weekProgress(week: Week): Progress {
  return progress(week.days.flatMap(daySets));
}

/** Progress over one day's sets; undefined for a rest day, which shows no pill. */
export function dayProgress(day: Day): Progress | undefined {
  if (day.type === "REST") return undefined;
  return progress(daySets(day));
}

/** Progress over one exercise's sets. */
export function exerciseProgress(exercise: BlockExercise): Progress {
  return progress(exercise.sets);
}

export function weekSummary(week: Week): string {
  const training = week.days.filter((d) => d.type !== "REST").length;
  const sets = week.days.flatMap(daySets).length;
  return `${plural(training, "training day")} · ${plural(sets, "set")}`;
}

export function daySummary(day: Day): string {
  const exercises = day.blocks.flatMap((b) => b.exercises).length;
  const sets = daySets(day).length;
  return `${plural(day.blocks.length, "block")} · ${plural(exercises, "exercise")} · ${plural(sets, "set")}`;
}

export function blockSummary(block: Block): string {
  const sets = block.exercises.reduce((sum, ex) => sum + ex.sets.length, 0);
  return `${plural(block.exercises.length, "exercise")} · ${plural(sets, "set")}`;
}

/**
 * "{sets} set(s) · {reps} × {weight} {unit} · RPE {rpe}" from the first set, omitting any part whose
 * column is hidden or empty. Weight uses the viewer's unit and rounding (004).
 */
export function exerciseSummary(
  exercise: BlockExercise,
  block: Block,
  weightUnit: WeightUnit,
  weightStep?: number,
): string {
  const parts: string[] = [plural(exercise.sets.length, "set")];
  const first = exercise.sets[0];
  if (!first) return parts[0];
  const valueOf = (type: ColumnType): { column: Column; value: number } | undefined => {
    const column = block.columns.find((c) => c.type === type);
    if (!column) return undefined;
    const cell = first.values[column.clientId];
    if (!cell || cell.value === null || cell.value === undefined) return undefined;
    return { column, value: cell.value };
  };
  const reps = valueOf("REPS");
  const weight = valueOf("WEIGHT");
  const weightText = weight ? `${displayWeight(weight.value, weightUnit, false, weightStep).text} ${weightUnit}` : undefined;
  if (reps && weightText) parts.push(`${reps.value} × ${weightText}`);
  else if (weightText) parts.push(weightText);
  else if (reps) parts.push(`${reps.value} reps`);
  const rpe = valueOf("RPE");
  if (rpe) parts.push(`RPE ${rpe.value}`);
  return parts.join(" · ");
}
