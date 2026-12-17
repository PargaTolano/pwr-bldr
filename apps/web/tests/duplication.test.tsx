import type { Block, ProgramContent } from "@pwr-bldr/shared";
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { cloneBlock, draftReducer } from "../src/lib/draftReducer";
import { block, mockApi, openEditor, PID, program, renderAt, session, SQUAT, uid } from "./helpers";

const REPS = uid(2);
const filled = (): Block => {
  const b = block({
    exercises: [
      {
        id: uid(30),
        exerciseId: SQUAT,
        exerciseName: "Barbell Squat",
        sets: [
          {
            id: uid(40),
            values: { [REPS]: { value: 5 }, [uid(4)]: { value: 100, source: "manual" } },
            status: "ATTEMPTED",
            notes: "hard",
            performed: { [REPS]: 4 },
          },
        ],
      },
    ],
  });
  b.columns[0] = { ...b.columns[0]!, feedbackable: true };
  return b;
};

const ids = (b: Block) => [
  b.id,
  ...b.columns.map((c) => c.clientId),
  ...b.exercises.flatMap((e) => [e.id, ...e.sets.map((s) => s.id)]),
];

const start = (saved: ProgramContent) => draftReducer(null, { type: "start", program: saved });

describe("cloneBlock (FR-019)", () => {
  it("gives new ids, keeps values and flags, and resets feedback", () => {
    const original = filled();
    const copy = cloneBlock(original);
    for (const id of ids(copy)) expect(ids(original)).not.toContain(id);
    expect(copy.columns.map((c) => [c.name, c.feedbackable ?? false])).toEqual(
      original.columns.map((c) => [c.name, c.feedbackable ?? false]),
    );
    const set = copy.exercises[0]!.sets[0]!;
    const newReps = copy.columns[0]!.clientId;
    expect(set.values[newReps]).toEqual({ value: 5 });
    expect(set.values[copy.columns[2]!.clientId]).toEqual({ value: 100, source: "manual" });
    expect(set).toMatchObject({ status: "PENDING", notes: "", performed: {} });
  });
});

describe("duplicate actions (FR-018)", () => {
  it("places copies right after the original", () => {
    const saved = program({
      weeks: [
        { id: uid(20), days: [{ id: uid(21), type: "TRAINING", blocks: [filled(), block({ id: uid(11), title: "Other" })] }] },
        { id: uid(22), days: [] },
      ],
    });
    let state = start(saved);
    state = draftReducer(state, { type: "duplicateBlock", week: 0, day: 0, block: 0 });
    expect(state!.weeks[0]!.days[0]!.blocks.map((b) => b.title)).toEqual(["Main lift", "Main lift", "Other"]);
    state = draftReducer(state, { type: "duplicateDay", week: 0, day: 0 });
    expect(state!.weeks[0]!.days).toHaveLength(2);
    expect(state!.weeks[0]!.days[1]!.id).not.toBe(uid(21));
    state = draftReducer(state, { type: "duplicateWeek", week: 0 });
    expect(state!.weeks.map((w) => w.days.length)).toEqual([2, 2, 0]);
    expect(state!.weeks[1]!.id).not.toBe(uid(20));
  });

  it("gives a weekday copy the next free weekday, or refuses (FR-021)", () => {
    const saved = program({
      dayLabeling: "WEEKDAYS",
      weeks: [
        {
          id: uid(20),
          days: [
            { id: uid(21), type: "REST", weekday: "MON", blocks: [] },
            { id: uid(22), type: "REST", weekday: "TUE", blocks: [] },
            { id: uid(23), type: "REST", weekday: "FRI", blocks: [] },
            { id: uid(24), type: "REST", weekday: "SUN", blocks: [] },
          ],
        },
      ],
    });
    const state = start(saved);
    expect(draftReducer(state, { type: "duplicateDay", week: 0, day: 0 })).toEqual(state);
    expect(draftReducer(state, { type: "duplicateDay", week: 0, day: 3 })).toEqual(state);
    const next = draftReducer(state, { type: "duplicateDay", week: 0, day: 1 });
    expect(next!.weeks[0]!.days.map((d) => d.weekday)).toEqual(["MON", "TUE", "WED", "FRI", "SUN"]);
  });
});

describe("duplicate buttons", () => {
  it("duplicate a block in editing mode and Discard drops it", async () => {
    const { user } = await openEditor(program());
    await user.click(screen.getByRole("button", { name: "Duplicate block Main lift" }));
    expect(screen.getAllByRole("heading", { name: "Main lift" })).toHaveLength(2);
    await user.click(screen.getByRole("button", { name: "Discard" }));
    await user.click(screen.getByRole("button", { name: "Discard changes" }));
    expect(screen.getAllByRole("heading", { name: "Main lift" })).toHaveLength(1);
  });

  it("explain why a weekday cannot be duplicated", async () => {
    await openEditor(
      program({
        dayLabeling: "WEEKDAYS",
        weeks: [{ id: uid(20), days: [{ id: uid(21), type: "REST", weekday: "SUN", blocks: [] }] }],
      }),
    );
    const button = screen.getByRole("button", { name: "Duplicate Sunday" });
    expect(button).toBeDisabled();
    expect(button).toHaveAccessibleDescription("This week has no free weekday after this day.");
  });

  it.each(["OWNER", "VIEW_COPY", "TRAINEE"] as const)("are absent in viewing mode (%s)", async (role) => {
    mockApi({ ...session, [`GET /programs/${PID}`]: () => ({ body: program({ access: { role, coach: null, trainee: null } }) }) });
    renderAt(`/programs/${PID}`);
    await screen.findByRole("heading", { name: "Strength" });
    expect(screen.queryByRole("button", { name: /Duplicate/ })).not.toBeInTheDocument();
    void within;
  });
});
