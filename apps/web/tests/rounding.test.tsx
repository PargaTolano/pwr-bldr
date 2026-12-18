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

/** Opens the rounding pill and chooses a step (programs-ux FR-020). */
async function chooseRounding(user: ReturnType<typeof import("@testing-library/user-event").default.setup>, label: string) {
  await user.click(await screen.findByRole("button", { name: /^Rounding: / }));
  await user.click(await screen.findByRole("menuitemradio", { name: label }));
}

describe("weight rounding (004 FR-026 to FR-031)", () => {
  it("offers the rounding steps on a block with a weight column", async () => {
    const { user } = await openEditor(withWeight());
    await user.click(screen.getByRole("button", { name: "Rounding: none" }));
    const items = (await screen.findAllByRole("menuitemradio")).map((o) => o.textContent);
    expect(items).toEqual(["None", "1", "1.5", "2", "2.5", "5"]);
    await user.click(screen.getByRole("menuitemradio", { name: "2.5" }));
    expect(screen.getByRole("button", { name: "Rounding: 2.5 kg" })).toBeInTheDocument();
  });

  it("marks a rounded weight and gives its exact value on hover", async () => {
    mockApi({
      ...session,
      [`GET /programs/${PID}`]: () => ({ body: withWeight("TRAINEE") }),
    });
    const { user } = renderAt(`/programs/${PID}`);
    await chooseRounding(user, "2.5");
    expect(screen.getByLabelText("Rounded from 106.5 kg")).toHaveTextContent("≈");
  });

  it("sends nothing to the server when the rounding changes", async () => {
    const { calls } = await openEditor(withWeight());
    await screen.findByRole("button", { name: /^Rounding: / });
    expect(calls.filter((c) => !c.startsWith("GET "))).toEqual([]);
  });

  it("keeps the rounding for the viewer's device and returns to None", async () => {
    const { user } = await openEditor(withWeight());
    await chooseRounding(user, "5");
    expect(screen.getByRole("button", { name: "Rounding: 5 kg" })).toBeInTheDocument();
    await chooseRounding(user, "None");
    expect(screen.getByRole("button", { name: "Rounding: none" })).toBeInTheDocument();
  });

  it("shows the selector to a trainee in viewing mode too", async () => {
    mockApi({
      ...session,
      [`GET /programs/${PID}`]: () => ({ body: withWeight("TRAINEE") }),
    });
    renderAt(`/programs/${PID}`);
    expect(await screen.findByRole("button", { name: /^Rounding: / })).toBeInTheDocument();
  });
});
