import type { ProgramContent } from "@pwr-bldr/shared";
import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { block, mockApi, PID, program, renderAt, session, SQUAT, uid, openEditor } from "./helpers";

const WEIGHT = uid(4);
const BLOCK = uid(10);

/** One block with a WEIGHT column and a typed 106.5 kg, viewed by an owner or a trainee. */
function withWeight(role: "OWNER" | "TRAINEE" = "OWNER"): ProgramContent {
  const b = block({
    id: BLOCK,
    columns: [{ clientId: WEIGHT, name: "Weight", type: "WEIGHT" }],
    exercises: [{ id: uid(30), exerciseId: SQUAT, exerciseName: "Barbell Squat", sets: [{ id: uid(40), values: { [WEIGHT]: { value: 106.5, source: "manual" } } }] }],
  });
  return program({
    access: { role, coach: null, trainee: null },
    weeks: [{ id: uid(20), days: [{ id: uid(21), type: "TRAINING", blocks: [b] }] }],
  });
}

describe("weight rounding (004 FR-026 to FR-031)", () => {
  it("offers the rounding steps on a block with a weight column", async () => {
    const { user } = await openEditor(withWeight());
    const select = screen.getByLabelText("Weight rounding");
    expect(within(select).getAllByRole("option").map((o) => o.textContent)).toEqual(["None", "1", "1.5", "2", "2.5", "5"]);
    await user.selectOptions(select, "2.5");
    expect(screen.getByText("Rounded to 2.5 kg")).toBeInTheDocument();
  });

  it("marks a rounded weight and gives its exact value on hover", async () => {
    mockApi({
      ...session,
      [`GET /programs/${PID}`]: () => ({ body: withWeight("TRAINEE") }),
    });
    const { user } = renderAt(`/programs/${PID}`);
    await user.selectOptions(await screen.findByLabelText("Weight rounding"), "2.5");
    expect(screen.getByLabelText("Rounded from 106.5 kg")).toHaveTextContent("≈");
  });

  it("sends nothing to the server when the rounding changes", async () => {
    const { calls } = await openEditor(withWeight());
    await screen.findByLabelText("Weight rounding");
    expect(calls.filter((c) => !c.startsWith("GET "))).toEqual([]);
  });

  it("keeps the rounding for the viewer's device and returns to None", async () => {
    const { user } = await openEditor(withWeight());
    await user.selectOptions(screen.getByLabelText("Weight rounding"), "5");
    expect(screen.getByText("Rounded to 5 kg")).toBeInTheDocument();
    await user.selectOptions(screen.getByLabelText("Weight rounding"), "none");
    expect(screen.queryByText(/Rounded to/)).not.toBeInTheDocument();
  });

  it("shows the selector to a trainee in viewing mode too", async () => {
    mockApi({
      ...session,
      [`GET /programs/${PID}`]: () => ({ body: withWeight("TRAINEE") }),
    });
    renderAt(`/programs/${PID}`);
    expect(await screen.findByLabelText("Weight rounding")).toBeInTheDocument();
  });
});
