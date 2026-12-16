import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockApi, openEditor, PID, renderAt, session, uid, withRows } from "./helpers";

const rows = (rpe: number) => [
  { id: uid(30), exerciseId: "Barbell_Squat", exerciseName: "Barbell Squat", values: { [uid(5)]: { value: rpe, source: "manual" as const } } },
];

describe("block table", () => {
  it("shows RPE with @, the unit in the header, and is read-only in view mode", async () => {
    mockApi({ ...session, [`GET /programs/${PID}`]: () => ({ body: withRows(rows(7.5)) }) });
    renderAt(`/programs/${PID}`);
    expect(await screen.findByText("@7.5")).toBeInTheDocument();
    expect(screen.getByRole("columnheader", { name: "Weight (kg)" })).toBeInTheDocument();
    expect(screen.queryByRole("spinbutton")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add row" })).not.toBeInTheDocument();
  });

  it("shows lbs for imperial programs", async () => {
    mockApi({ ...session, [`GET /programs/${PID}`]: () => ({ body: withRows(rows(8), { unitSystem: "IMPERIAL" }) }) });
    renderAt(`/programs/${PID}`);
    expect(await screen.findByRole("columnheader", { name: "Weight (lbs)" })).toBeInTheDocument();
  });

  it("highlights invalid cells and blocks Save", async () => {
    const { user } = await openEditor(withRows(rows(8)));
    const input = screen.getByLabelText("RPE, row 1");
    await user.clear(input);
    await user.type(input, "11");
    expect(screen.getByText("RPE must be 1 to 10, in steps of 0.5.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  it("requires an exercise on a new row", async () => {
    const { user } = await openEditor(withRows([]));
    await user.click(screen.getByRole("button", { name: "Add row" }));
    expect(screen.getByText("Choose an exercise.")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  it("rejects a duplicate column name", async () => {
    const { user } = await openEditor(withRows([]));
    await user.click(screen.getByRole("button", { name: "Add column" }));
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByLabelText("Column name"), "reps");
    await user.click(within(dialog).getByRole("button", { name: "Add column" }));
    expect(await within(dialog).findByText("Column names must be unique in the block.")).toBeInTheDocument();
  });

  it("disables exercises already in the block", async () => {
    const { user } = await openEditor(withRows(rows(8)), {
      "GET /exercises": () => ({ body: [{ id: "Barbell_Squat", name: "Barbell Squat", equipment: "barbell" }] }),
    });
    await user.click(screen.getByRole("button", { name: "Add row" }));
    await user.click(screen.getByRole("button", { name: "Choose exercise" }));
    expect(await screen.findByRole("button", { name: /already in this block/ })).toBeDisabled();
  });
});
