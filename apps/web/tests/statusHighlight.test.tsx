import type { ExerciseSet, ProgramContent, ProgramRole } from "@pwr-bldr/shared";
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { block, mockApi, openEditor, PID, program, renderAt, session, SQUAT, uid } from "./helpers";

const OF = "Barbell Squat, set 1";
const REPS = uid(2);

function withSet(set: Partial<ExerciseSet>, role: ProgramRole = "OWNER"): ProgramContent {
  const b = block({
    exercises: [{ id: uid(30), exerciseId: SQUAT, exerciseName: "Barbell Squat", sets: [{ id: uid(40), values: { [REPS]: { value: 5 } }, ...set }] }],
  });
  return program({
    access: { role, coach: null, trainee: null },
    weeks: [{ id: uid(20), days: [{ id: uid(21), type: "TRAINING", blocks: [b] }] }],
  });
}

const rowOf = () => screen.getByLabelText(`Status, ${OF}`).closest("tr");

describe("status highlighting (004 FR-014 to FR-018)", () => {
  it("tints a Completed row green and its status text in the success color", async () => {
    await openEditor(withSet({ status: "COMPLETED" }));
    expect(rowOf()).toHaveClass("bg-success/[0.08]");
    expect(screen.getByLabelText(`Status, ${OF}`)).toHaveClass("text-success-text");
  });

  it("tints an Attempted row blue in the info color", async () => {
    await openEditor(withSet({ status: "ATTEMPTED" }));
    expect(rowOf()).toHaveClass("bg-info/[0.08]");
    expect(screen.getByLabelText(`Status, ${OF}`)).toHaveClass("text-info-text");
  });

  it("leaves a Pending row and its status text unchanged", async () => {
    await openEditor(withSet({ status: "PENDING" }));
    expect(rowOf()).not.toHaveClass("bg-success/[0.08]");
    expect(rowOf()).not.toHaveClass("bg-info/[0.08]");
    expect(screen.getByLabelText(`Status, ${OF}`)).not.toHaveClass("text-success-text");
    expect(screen.getByLabelText(`Status, ${OF}`)).not.toHaveClass("text-info-text");
  });

  it("applies the new tint at once when the status changes in editing mode", async () => {
    const { user } = await openEditor(withSet({ status: "PENDING" }));
    await user.selectOptions(screen.getByLabelText(`Status, ${OF}`), "COMPLETED");
    expect(rowOf()).toHaveClass("bg-success/[0.08]");
  });

  it("colors the read-only status label for viewers", async () => {
    mockApi({
      ...session,
      [`GET /programs/${PID}`]: () => ({ body: withSet({ status: "COMPLETED" }, "VIEW_COPY") }),
    });
    renderAt(`/programs/${PID}`);
    const label = await screen.findByText("Completed");
    expect(label).toHaveClass("text-success-text");
  });
});
