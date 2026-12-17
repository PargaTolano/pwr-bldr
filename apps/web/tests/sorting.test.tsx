import type { ProgramContent } from "@pwr-bldr/shared";
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { withinList } from "../src/components/SortableList";
import { draftReducer, type DraftAction } from "../src/lib/draftReducer";
import { block, mockApi, openEditor, PID, PLANK, program, renderAt, session, SQUAT, uid, withExercises } from "./helpers";

const set = (n: number) => ({ id: uid(n), values: { [uid(2)]: { value: n } } });
const exercises = [
  { id: uid(30), exerciseId: SQUAT, exerciseName: "Barbell Squat", sets: [set(41), set(42), set(43)] },
  { id: uid(31), exerciseId: PLANK, exerciseName: "Plank", sets: [] },
];
const apply = (state: ProgramContent, action: DraftAction) => draftReducer(state, action)!;
const at = { week: 0, day: 0 };

const nested = program({
  weeks: [
    {
      id: uid(20),
      days: [
        { id: uid(21), type: "TRAINING", blocks: [block({ id: uid(10), exercises }), block({ id: uid(11) })] },
        { id: uid(22), type: "REST", blocks: [] },
      ],
    },
    { id: uid(23), days: [] },
  ],
});

describe("move actions", () => {
  const ids = (items: { id?: string }[]) => items.map((item) => item.id);

  it("moves weeks, days, blocks, exercises and sets with their contents", () => {
    const weeks = apply(nested, { type: "moveWeek", from: 1, to: 0 }).weeks;
    expect(ids(weeks)).toEqual([uid(23), uid(20)]);
    expect(weeks[1]).toEqual(nested.weeks[0]);

    const days = apply(nested, { type: "moveDay", week: 0, from: 0, to: 1 }).weeks[0]!.days;
    expect(ids(days)).toEqual([uid(22), uid(21)]);

    const blocks = apply(nested, { type: "moveBlock", ...at, from: 1, to: 0 }).weeks[0]!.days[0]!.blocks;
    expect(ids(blocks)).toEqual([uid(11), uid(10)]);

    const moved = apply(nested, { type: "moveExercise", ...at, block: 0, from: 1, to: 0 }).weeks[0]!.days[0]!.blocks[0]!;
    expect(ids(moved.exercises)).toEqual([uid(31), uid(30)]);
    expect(moved.exercises[1]).toEqual(exercises[0]);

    const sets = apply(nested, { type: "moveSet", ...at, block: 0, exercise: 0, from: 2, to: 0 })
      .weeks[0]!.days[0]!.blocks[0]!.exercises[0]!.sets;
    expect(sets).toEqual([set(43), set(41), set(42)]);
  });

  it("leaves weekdays in place when days move", () => {
    const day = (n: number, weekday: "MON" | "WED" | "FRI") => ({ id: uid(n), type: "REST" as const, weekday, blocks: [] });
    const state = program({
      dayLabeling: "WEEKDAYS",
      weeks: [{ id: uid(20), days: [day(1, "MON"), day(2, "WED"), day(3, "FRI")] }],
    });
    const days = apply(state, { type: "moveDay", week: 0, from: 2, to: 0 }).weeks[0]!.days;
    expect(ids(days)).toEqual([uid(3), uid(1), uid(2)]);
    expect(days.map((d) => d.weekday)).toEqual(["MON", "WED", "FRI"]);
  });

  it.each([[0, 0], [0, 9], [-1, 0]])("ignores a move from %s to %s", (from, to) => {
    expect(apply(nested, { type: "moveWeek", from, to })).toBe(nested);
    expect(apply(nested, { type: "moveSet", ...at, block: 0, exercise: 0, from, to })).toBe(nested);
  });
});

describe("drag handles", () => {
  const saved = withExercises(exercises);
  const names = ["Week 1", "Day 1", "block Main lift", "Barbell Squat", "Plank", "set 3 of Barbell Squat"];

  it("appear on every item in edit mode", async () => {
    await openEditor(saved);
    for (const name of names) expect(screen.getByRole("button", { name: `Drag ${name}` })).toBeInTheDocument();
  });

  it("are absent in view mode", async () => {
    mockApi({ ...session, [`GET /programs/${PID}`]: () => ({ body: saved }) });
    renderAt(`/programs/${PID}`);
    await screen.findByRole("button", { name: "Edit" });
    expect(screen.queryByRole("button", { name: /^Drag / })).not.toBeInTheDocument();
  });
});

describe("drop rule", () => {
  const rect = (top: number) => ({ top, bottom: top + 40, left: 0, right: 300, width: 300, height: 40 });
  const rects = [rect(100), rect(140)];

  it("accepts a drop on or just beside the list", () => {
    expect(withinList({ x: 10, y: 150 }, rects)).toBe(true);
    expect(withinList({ x: 10, y: 190 }, rects)).toBe(true);
  });

  it("rejects a drop away from the list", () => {
    expect(withinList({ x: 10, y: 400 }, rects)).toBe(false);
    expect(withinList({ x: 500, y: 120 }, rects)).toBe(false);
  });
});
