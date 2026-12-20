import type { ExerciseSet, ProgramContent, ProgramRole } from "@pwr-bldr/shared";
import { screen, within } from "@testing-library/react";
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

const rowOf = () => screen.getByRole("button", { name: /^Status: .+, set 1$/ }).closest<HTMLElement>("[role=row]");

describe("status pill (programs-ux FR-029, replaces 004 FR-013 to FR-018)", () => {
  it("shows Completed as a success pill with a check icon", async () => {
    await openEditor(withSet({ status: "COMPLETED" }));
    const pill = within(rowOf()!).getByText("Completed").closest("[data-slot=badge]");
    expect(pill).toHaveClass("bg-success-subtle", "text-success");
    expect(pill!.querySelector("svg")).toBeInTheDocument();
  });

  it("shows Attempted as a warning pill with a minus icon", async () => {
    await openEditor(withSet({ status: "ATTEMPTED" }));
    const pill = within(rowOf()!).getByText("Attempted").closest("[data-slot=badge]");
    expect(pill).toHaveClass("bg-warning-subtle", "text-warning");
    expect(pill!.querySelector("svg")).toBeInTheDocument();
  });

  it("shows Pending as a neutral pill", async () => {
    await openEditor(withSet({ status: "PENDING" }));
    const pill = within(rowOf()!).getByText("Pending").closest("[data-slot=badge]");
    expect(pill).toHaveClass("bg-surface-raised", "text-text-muted");
  });

  it("never tints a set row by status", async () => {
    await openEditor(withSet({ status: "COMPLETED" }));
    expect(rowOf()).not.toHaveClass("bg-success/[0.08]");
    expect(rowOf()).not.toHaveClass("bg-success-subtle");
    expect(rowOf()).not.toHaveClass("bg-warning-subtle");
  });

  it("shows the read-only status pill for viewers", async () => {
    mockApi({
      ...session,
      [`GET /programs/${PID}`]: () => ({ body: withSet({ status: "COMPLETED" }, "VIEW_COPY") }),
    });
    renderAt(`/programs/${PID}`);
    const label = await screen.findByText("Completed");
    expect(label.closest("[data-slot=badge]")).toHaveClass("text-success");
  });
});
