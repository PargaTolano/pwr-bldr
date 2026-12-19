import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockApi, openEditor, PID, program, renderAt, session, SQUAT, uid } from "./helpers";

describe("Add lift in the 1RM panel (FR-017)", () => {
  it("picks an exercise and sets its 1RM", async () => {
    const { user } = await openEditor(program(), {
      "GET /exercises": () => ({ body: [{ id: SQUAT, name: "Barbell Squat", equipment: "barbell", custom: false }] }),
    });
    await user.click(screen.getByRole("button", { name: "Add lift" }));
    await user.click(await screen.findByRole("button", { name: /^Barbell Squat/ }));
    const dialog = screen.getByRole("dialog", { name: "1RM: Barbell Squat" });
    await user.type(within(dialog).getByLabelText("One rep max (kg)"), "150");
    await user.click(within(dialog).getByRole("button", { name: "Use this 1RM" }));
    const panel = screen.getByRole("region", { name: "One rep maxes" });
    expect(within(panel).getByText("150 kg")).toBeInTheDocument();
  });

  it("is not offered while viewing", async () => {
    mockApi({
      ...session,
      [`GET /programs/${PID}`]: () => ({
        body: program({ oneRepMaxes: [{ exerciseId: uid(900), exerciseName: "Deadlift", value: 200 }] }),
      }),
    });
    renderAt(`/programs/${PID}`);
    expect(await screen.findByText("200 kg")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Add lift" })).not.toBeInTheDocument();
  });
});
