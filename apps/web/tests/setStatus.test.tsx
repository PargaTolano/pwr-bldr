import type { ExerciseSet, ProgramContent, ProgramRole } from "@pwr-bldr/shared";
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { block, mockApi, openEditor, PID, program, renderAt, session, SQUAT, uid } from "./helpers";

const OF = "Barbell Squat, set 1";
const REPS = uid(2);

function withSet(set: Partial<ExerciseSet>, role: ProgramRole = "OWNER", feedbackable = true): ProgramContent {
  const b = block({
    exercises: [{ id: uid(30), exerciseId: SQUAT, exerciseName: "Barbell Squat", sets: [{ id: uid(40), values: { [REPS]: { value: 5 } }, ...set }] }],
  });
  b.columns = b.columns.map((c) => (c.clientId === REPS ? { ...c, feedbackable } : c));
  return program({
    access: { role, coach: null, trainee: null },
    weeks: [{ id: uid(20), days: [{ id: uid(21), type: "TRAINING", blocks: [b] }] }],
  });
}

/** The status trigger for set 1 (contracts/ui.md: "Status: {X}, set {n}"). */
const statusButton = () => screen.getByRole("button", { name: /^Status: .+, set 1$/ });

/** Chooses a status from the "Set status" menu. */
async function chooseStatus(user: ReturnType<typeof import("@testing-library/user-event").default.setup>, status: string) {
  await user.click(statusButton());
  await user.click(await screen.findByRole("menuitemradio", { name: status }));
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

describe("set status (FR-023 to FR-027)", () => {
  it("shows Status right after Set with no column controls", async () => {
    const { user } = await openEditor(withSet({}));
    const table = screen.getByRole("table", { name: "Sets of Barbell Squat" });
    const headers = within(table).getAllByRole("columnheader");
    expect(headers[0]).toHaveTextContent("Set");
    expect(headers[1]).toHaveTextContent("Status");
    expect(screen.queryByRole("button", { name: /Edit column Status/ })).not.toBeInTheDocument();
    await chooseStatus(user, "Completed");
    expect(statusButton()).toHaveTextContent("Completed");
  });

  it.each(["OWNER", "FULL", "TRAINEE"] as const)("saves at once in viewing mode for %s", async (role) => {
    const { user, sent } = view(withSet({}, role));
    await screen.findByRole("heading", { name: "Strength" });
    await chooseStatus(user, "Completed");
    expect(sent).toEqual([{ version: 1, status: "COMPLETED" }]);
  });

  it("is read-only for view-and-copy recipients", async () => {
    view(withSet({ status: "ATTEMPTED", notes: "failed" }, "VIEW_COPY"));
    await screen.findByRole("heading", { name: "Strength" });
    expect(screen.queryByRole("button", { name: /^Status: / })).not.toBeInTheDocument();
    expect(screen.getByText("Attempted")).toBeInTheDocument();
    expect(screen.getByText("failed")).toBeInTheDocument();
  });

  it("offers a failure reason only for attempted sets and keeps it", async () => {
    const { user } = await openEditor(withSet({ status: "ATTEMPTED", failureReason: "failed last rep" }));
    expect(screen.getByLabelText(`Failure reason, ${OF}`)).toHaveValue("failed last rep");
    await chooseStatus(user, "Completed");
    expect(screen.queryByLabelText(`Failure reason, ${OF}`)).not.toBeInTheDocument();
    await chooseStatus(user, "Attempted");
    expect(screen.getByLabelText(`Failure reason, ${OF}`)).toHaveValue("failed last rep");
  });

  it("puts the failure reason in its own full-width row under the set", async () => {
    await openEditor(withSet({ status: "ATTEMPTED" }));
    const row = screen.getByLabelText(`Failure reason, ${OF}`).closest("[role=row]")!;
    expect(row.querySelectorAll("[role=cell]")).toHaveLength(1);
    expect(row.previousElementSibling).toContainElement(statusButton());
  });

  it("keeps set notes for any status", async () => {
    const { user } = await openEditor(withSet({ status: "PENDING", notes: "felt heavy" }));
    expect(screen.getByLabelText(`Notes, ${OF}`)).toHaveValue("felt heavy");
    await chooseStatus(user, "Completed");
    expect(screen.getByLabelText(`Notes, ${OF}`)).toHaveValue("felt heavy");
  });

  it("sends a failure reason on blur in viewing mode", async () => {
    const { user, sent } = view(withSet({ status: "ATTEMPTED" }, "TRAINEE"));
    await user.type(await screen.findByLabelText(`Failure reason, ${OF}`), "back pain");
    await user.tab();
    expect(sent).toEqual([{ version: 1, failureReason: "back pain" }]);
  });
});

describe("performed values (FR-008a, FR-008b)", () => {
  it("lets a trainee record what they did in feedbackable columns only", async () => {
    const { user, sent } = view(withSet({}, "TRAINEE"));
    const input = await screen.findByLabelText(`Reps performed, ${OF}`);
    expect(screen.queryByLabelText(`Weight performed, ${OF}`)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(`Reps, ${OF}`)).not.toBeInTheDocument();
    await user.type(input, "2.5");
    expect(screen.getByText("Enter a whole number of 1 or more.")).toBeInTheDocument();
    await user.clear(input);
    await user.type(input, "4");
    await user.tab();
    expect(sent).toEqual([{ version: 1, performed: { [REPS]: 4 } }]);
  });

  it("hides performed values when the column is not feedbackable", async () => {
    view(withSet({ performed: { [REPS]: 4 } }, "TRAINEE", false));
    await screen.findByRole("heading", { name: "Strength" });
    expect(screen.queryByLabelText(`Reps performed, ${OF}`)).not.toBeInTheDocument();
  });

  it("lets the coach mark a column feedbackable", async () => {
    const { user } = await openEditor(withSet({}, "OWNER", false));
    await user.click(screen.getByRole("button", { name: "Table columns" }));
    await user.click(screen.getByRole("button", { name: "Rename column Reps" }));
    const dialog = screen.getByRole("dialog");
    await user.click(within(dialog).getByRole("checkbox", { name: "Feedbackable" }));
    await user.click(within(dialog).getByRole("button", { name: "Apply" }));
    expect(screen.getByRole("columnheader", { name: "Done" })).toBeInTheDocument();
    expect(screen.getByLabelText(`Reps performed, ${OF}`)).toBeInTheDocument();
  });
});
