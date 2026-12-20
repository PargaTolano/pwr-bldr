import type { BlockExercise } from "@pwr-bldr/shared";
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockApi, openEditor, PID, renderAt, session, SQUAT, uid, withExercises } from "./helpers";

const squat = (...rpes: number[]): BlockExercise[] => [
  {
    id: uid(30),
    exerciseId: SQUAT,
    exerciseName: "Barbell Squat",
    sets: rpes.map((value, i) => ({ id: uid(40 + i), values: { [uid(5)]: { value, source: "manual" as const } } })),
  },
];
const button = (name: string) => screen.getByRole("button", { name });
const rpe = (set: number) => screen.getByLabelText(`RPE, Barbell Squat, set ${set}`);

describe("set tables", () => {
  it("orders columns Set, Status, values, Notes and shows Actions only in editing mode", async () => {
    await openEditor(withExercises(squat(8)));
    const table = screen.getByRole("table", { name: "Sets of Barbell Squat" });
    const headers = within(table).getAllByRole("columnheader").map((h) => h.textContent?.trim());
    expect(headers.slice(0, 2)).toEqual(["Set", "Status"]);
    expect(headers.indexOf("Notes")).toBeGreaterThan(headers.indexOf("Status"));
    expect(headers[headers.length - 1]).toBe("Set actions");
    expect(screen.getByRole("region", { name: "Sets for Barbell Squat" })).toBeInTheDocument();
    expect(button("Duplicate set 1 of Barbell Squat")).toBeInTheDocument();
  });

  it("gives each feedbackable column a Done cell and hides Actions in viewing mode", async () => {
    mockApi({ ...session, [`GET /programs/${PID}`]: () => ({ body: withExercises(squat(7.5)) }) });
    renderAt(`/programs/${PID}`);
    await screen.findByText("7.5");
    expect(screen.queryByRole("button", { name: /Duplicate set|Delete set/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("columnheader", { name: "Set actions" })).not.toBeInTheDocument();
  });

  it("shows RPE without a prefix, the unit in the header, and is read-only in view mode", async () => {
    mockApi({ ...session, [`GET /programs/${PID}`]: () => ({ body: withExercises(squat(7.5)) }) });
    renderAt(`/programs/${PID}`);
    expect(await screen.findByText("7.5")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Weight (kg)" })).toBeInTheDocument();
    expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Add|Duplicate|Delete|Drag/ })).not.toBeInTheDocument();
  });

  it("shows lbs for imperial programs", async () => {
    mockApi({ ...session, [`GET /programs/${PID}`]: () => ({ body: withExercises(squat(8), { unitSystem: "IMPERIAL" }) }) });
    renderAt(`/programs/${PID}`);
    expect(await screen.findByRole("columnheader", { name: "Weight (lbs)" })).toBeInTheDocument();
  });

  it("highlights invalid cells and blocks Save", async () => {
    const { user } = await openEditor(withExercises(squat(8)));
    await user.clear(rpe(1));
    await user.type(rpe(1), "11");
    expect(screen.getByText("RPE must be 1 to 10, in steps of 0.5.")).toBeInTheDocument();
    expect(button("Save changes")).toBeDisabled();
  });

  it("gives a new exercise one empty set and requires an exercise", async () => {
    const { user } = await openEditor(withExercises([]));
    await user.click(button("Add exercise"));
    expect(screen.getByRole("button", { name: "Duplicate set 1 of new exercise" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Duplicate set 2 of new exercise" })).not.toBeInTheDocument();
    expect(screen.getByText("Choose an exercise.")).toBeInTheDocument();
    expect(button("Save changes")).toBeDisabled();
  });

  it("adds, duplicates and deletes sets, renumbering them", async () => {
    const { user } = await openEditor(withExercises(squat(7, 9)));
    await user.click(button("Duplicate set 1 of Barbell Squat"));
    expect(rpe(2)).toHaveValue(7);
    expect(rpe(3)).toHaveValue(9);
    await user.clear(rpe(2));
    await user.type(rpe(2), "8");
    expect(rpe(1)).toHaveValue(7);
    await user.click(button("Delete set 1 of Barbell Squat"));
    expect(rpe(1)).toHaveValue(8);
    expect(rpe(2)).toHaveValue(9);
    await user.click(button("Add set to Barbell Squat"));
    expect(rpe(3)).toHaveValue(null);
    for (const set of [3, 2, 1]) await user.click(button(`Delete set ${set} of Barbell Squat`));
    expect(screen.getByText("No sets yet.")).toBeInTheDocument();
    expect(button("Save changes")).toBeEnabled();
  });

  it("adds a column to every set table", async () => {
    const two = [...squat(8), { id: uid(31), exerciseId: uid(902), exerciseName: "Plank", sets: [{ id: uid(50), values: {} }] }];
    const { user } = await openEditor(withExercises(two));
    expect(screen.queryByRole("columnheader", { name: "RIR" })).not.toBeInTheDocument();
    await user.click(button("Table columns"));
    await user.click(button("Add column"));
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByLabelText("Column name"), "RIR");
    await user.click(within(dialog).getByRole("button", { name: "Add column" }));
    expect(await screen.findAllByRole("columnheader", { name: "RIR" })).toHaveLength(2);
  });

  it("rejects a duplicate column name", async () => {
    const { user } = await openEditor(withExercises([]));
    await user.click(button("Table columns"));
    await user.click(button("Add column"));
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByLabelText("Column name"), "reps");
    await user.click(within(dialog).getByRole("button", { name: "Add column" }));
    expect(await within(dialog).findByText("Column names must be unique in the block.")).toBeInTheDocument();
  });

  it("disables exercises already in the block", async () => {
    const { user } = await openEditor(withExercises(squat(8)), {
      "GET /exercises": () => ({ body: [{ id: SQUAT, name: "Barbell Squat", equipment: "barbell", custom: false }] }),
    });
    await user.click(button("Add exercise"));
    await user.click(button("Choose exercise"));
    expect(await screen.findByRole("button", { name: /already in this block/ })).toBeDisabled();
  });
});
