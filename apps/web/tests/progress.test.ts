import type { Block, BlockExercise, Day, ExerciseSet, Week } from "@pwr-bldr/shared";
import { describe, expect, it } from "vitest";
import {
  blockSummary,
  progress,
  dayProgress,
  daySummary,
  exerciseProgress,
  exerciseSummary,
  progressTone,
  weekProgress,
  weekSummary,
} from "../src/lib/programSummary";

const set = (status: ExerciseSet["status"] = "PENDING"): ExerciseSet => ({ id: crypto.randomUUID(), values: {}, status });
const exercise = (sets: ExerciseSet[]): BlockExercise => ({ id: crypto.randomUUID(), exerciseId: "e", exerciseName: "Squat", sets });
const block = (exercises: BlockExercise[], columns: Block["columns"] = []): Block => ({
  id: crypto.randomUUID(),
  title: "Main",
  notes: "",
  columns,
  exercises,
});
const day = (blocks: Block[], type: Day["type"] = "TRAINING"): Day => ({ id: crypto.randomUUID(), type, blocks });

describe("progress (FR-019a)", () => {
  it("counts Completed sets over all sets", () => {
    expect(progress([set("COMPLETED"), set("COMPLETED"), set("PENDING")])).toEqual({ done: 2, total: 3 });
  });

  it("uses the Completed style only when every set is Completed", () => {
    expect(progressTone({ done: 3, total: 3 })).toBe("success");
    expect(progressTone({ done: 2, total: 3 })).toBe("neutral");
    expect(progressTone({ done: 0, total: 0 })).toBe("neutral");
  });

  it("gives rest days no progress", () => {
    expect(dayProgress(day([block([exercise([set("COMPLETED")])])], "REST"))).toBeUndefined();
  });

  it("sums a week over its training days only", () => {
    const rest = day([block([exercise([set(), set()])])], "REST");
    const training = day([block([exercise([set("COMPLETED"), set()])])]);
    const week = { id: "w", days: [training, rest] } as unknown as Week;
    expect(weekProgress(week)).toEqual({ done: 1, total: 2 });
  });

  it("counts an exercise's sets", () => {
    expect(exerciseProgress(exercise([set("COMPLETED"), set("COMPLETED"), set("COMPLETED")]))).toEqual({ done: 3, total: 3 });
  });
});

describe("summaries (data-model §5)", () => {
  it("summarises a week in training days and sets", () => {
    const week = { id: "w", days: [day([block([exercise([set()])])]), day([], "REST")] } as unknown as Week;
    expect(weekSummary(week)).toBe("1 training day · 1 set");
  });

  it("summarises a day in blocks, exercises and sets", () => {
    const d = day([block([exercise([set(), set()]), exercise([set()])]), block([exercise([set()])])]);
    expect(daySummary(d)).toBe("2 blocks · 3 exercises · 4 sets");
  });

  it("summarises a block in exercises and sets", () => {
    expect(blockSummary(block([exercise([set(), set()]), exercise([set(), set()])]))).toBe("2 exercises · 4 sets");
  });

  it("omits the parts of an exercise summary whose column is hidden", () => {
    const columns = [{ clientId: "r", name: "Reps", type: "REPS" as const }];
    const first: ExerciseSet = { id: "s", status: "PENDING", values: { r: { value: 5, source: "manual" } } };
    const ex = exercise([first]);
    expect(exerciseSummary(ex, block([ex], columns), "kg")).toBe("1 set · 5 reps");
  });
});
