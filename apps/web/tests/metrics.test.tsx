import type { ProgramContent } from "@pwr-bldr/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { block, mockApi, openEditor, PID, program, renderAt, session, SQUAT, uid } from "./helpers";

const OF = "Barbell Squat, set 1";
const TIME = uid(4);
const POWER = uid(5);

function withMetrics(role: "OWNER" | "TRAINEE" = "OWNER", seconds: number | null = null): ProgramContent {
  const b = block({
    columns: [
      { clientId: TIME, name: "Time", type: "TIME" },
      { clientId: POWER, name: "Power", type: "POWER" },
    ],
    exercises: [
      {
        id: uid(30),
        exerciseId: SQUAT,
        exerciseName: "Barbell Squat",
        sets: [{ id: uid(40), values: { [TIME]: { value: seconds, source: "manual" }, [POWER]: { value: 250 } } }],
      },
    ],
  });
  return program({
    access: { role, coach: null, trainee: null },
    weeks: [{ id: uid(20), days: [{ id: uid(21), type: "TRAINING", blocks: [b] }] }],
  });
}

describe("time, distance and power (004 FR-001 to FR-006)", () => {
  it("offers Time, Distance and Power as column types", async () => {
    const plain = program({ weeks: [{ id: uid(20), days: [{ id: uid(21), type: "TRAINING", blocks: [block()] }] }] });
    const { user } = await openEditor(plain);
    await user.click(screen.getByRole("button", { name: "Table columns" }));
    await user.click(screen.getByRole("button", { name: "Add column" }));
    const dialog = await screen.findByRole("dialog");
    const options = within(within(dialog).getByLabelText("Data type")).getAllByRole("option").map((o) => o.textContent);
    expect(options).toEqual(expect.arrayContaining(["Time (m:ss)", "Distance", "Power (W)"]));
  });

  it("shows power in watts in viewing mode", async () => {
    mockApi({ ...session, [`GET /programs/${PID}`]: () => ({ body: withMetrics("TRAINEE") }) });
    renderAt(`/programs/${PID}`);
    expect(await screen.findByText("250 W")).toBeInTheDocument();
  });

  it("formats a typed time to hundredths on blur", async () => {
    const { user } = await openEditor(withMetrics());
    const input = screen.getByLabelText(`Time, ${OF}`);
    await user.clear(input);
    await user.type(input, "0:10.5");
    await user.tab();
    await waitFor(() => expect(screen.getByLabelText(`Time, ${OF}`)).toHaveValue("0:10.50"));
  });

  it("flags a time with seconds out of range", async () => {
    const { user } = await openEditor(withMetrics());
    const input = screen.getByLabelText(`Time, ${OF}`);
    await user.clear(input);
    await user.type(input, "7:75");
    await user.tab();
    expect(screen.getByLabelText(`Time, ${OF}`)).toHaveAttribute("aria-invalid", "true");
  });
});
