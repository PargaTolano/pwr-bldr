import type { ExerciseSet, ProgramContent, ProgramRole } from "@pwr-bldr/shared";
import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { block, mockApi, openEditor, PID, program, renderAt, session, SQUAT, uid } from "./helpers";

const OF = "Barbell Squat, set 1";
const REPS = uid(2);

function withSet(set: Partial<ExerciseSet>, role: ProgramRole = "TRAINEE", notes = ""): ProgramContent {
  const b = block({
    notes,
    exercises: [{ id: uid(30), exerciseId: SQUAT, exerciseName: "Barbell Squat", sets: [{ id: uid(40), values: { [REPS]: { value: 5 } }, ...set }] }],
  });
  return program({
    access: { role, coach: null, trainee: null },
    weeks: [{ id: uid(20), days: [{ id: uid(21), type: "TRAINING", blocks: [b] }] }],
  });
}

/** Opens a program in viewing mode and records every feedback request. */
function view(saved: ProgramContent) {
  const sent: unknown[] = [];
  mockApi({
    ...session,
    [`GET /programs/${PID}`]: () => ({ body: saved }),
    [`PATCH /programs/${PID}/sets/${uid(40)}/feedback`]: (body) => {
      sent.push(body);
      return { body: saved };
    },
  });
  return { ...renderAt(`/programs/${PID}`), sent };
}

describe("set notes (004 FR-019 to FR-025)", () => {
  it("titles the block notes Coach notes in editing and viewing mode", async () => {
    await openEditor(withSet({}, "OWNER"));
    expect(screen.getByText("Coach notes")).toBeInTheDocument();
  });

  it("titles the block notes Coach notes in viewing mode, read only", async () => {
    view(withSet({}, "VIEW_COPY", "Brace hard."));
    expect(await screen.findByText("Coach notes")).toBeInTheDocument();
    expect(screen.getByText("Read only")).toBeInTheDocument();
    expect(screen.getByText("Brace hard.")).toBeInTheDocument();
  });

  it("hides empty block notes in viewing mode", async () => {
    view(withSet({}, "VIEW_COPY"));
    expect(await screen.findByRole("heading", { name: "Main lift" })).toBeInTheDocument();
    expect(screen.queryByText("Coach notes")).not.toBeInTheDocument();
  });

  it.each(["PENDING", "COMPLETED", "ATTEMPTED"] as const)("gives a %s set a Notes cell", async (status) => {
    view(withSet({ status }, "TRAINEE"));
    expect(await screen.findByLabelText(`Notes, ${OF}`)).toBeInTheDocument();
  });

  it("sends a trainee's note with notes on blur", async () => {
    const { user, sent } = view(withSet({ status: "PENDING" }, "TRAINEE"));
    await user.type(await screen.findByLabelText(`Notes, ${OF}`), "felt heavy");
    await user.tab();
    expect(sent).toEqual([{ version: 1, notes: "felt heavy" }]);
  });

  it("refuses a note over 500 characters and sends nothing", async () => {
    const { user, sent } = view(withSet({ status: "PENDING" }, "TRAINEE"));
    await user.click(await screen.findByLabelText(`Notes, ${OF}`));
    await user.paste("x".repeat(501));
    await user.tab();
    expect(screen.getByText("Use at most 500 characters.")).toBeInTheDocument();
    expect(sent).toEqual([]);
  });

  it("shows a view-and-copy recipient the note read-only", async () => {
    view(withSet({ status: "PENDING", notes: "keep it light" }, "VIEW_COPY"));
    expect(await screen.findByText("keep it light")).toBeInTheDocument();
    expect(screen.queryByLabelText(`Notes, ${OF}`)).not.toBeInTheDocument();
  });

  it("shows the failure reason only for attempted sets", async () => {
    view(withSet({ status: "ATTEMPTED", failureReason: "back pain" }, "TRAINEE"));
    expect(await screen.findByLabelText(`Failure reason, ${OF}`)).toHaveValue("back pain");
  });

  it("hides the failure reason for a set that is not attempted", async () => {
    view(withSet({ status: "PENDING", failureReason: "back pain" }, "TRAINEE"));
    await screen.findByRole("button", { name: /^Status: Pending, set 1$/ });
    expect(screen.queryByLabelText(`Failure reason, ${OF}`)).not.toBeInTheDocument();
  });
});
