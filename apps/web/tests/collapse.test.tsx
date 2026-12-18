import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockApi, PID, program, renderAt, session, SQUAT, uid, withExercises } from "./helpers";

describe("collapsible sections (FR-019)", () => {
  it("collapses and expands a week without changing what is shown inside it", async () => {
    const exercises = [{ id: uid(30), exerciseId: SQUAT, exerciseName: "Barbell Squat", sets: [] }];
    mockApi({ ...session, [`GET /programs/${PID}`]: () => ({ body: withExercises(exercises) }) });
    const { user } = renderAt(`/programs/${PID}`);
    const toggle = await screen.findByRole("button", { name: "Collapse Week 1" });
    expect(toggle).toHaveAttribute("aria-expanded", "true");
    expect(screen.getByRole("button", { name: "Barbell Squat" })).toBeInTheDocument();

    await user.click(toggle);
    expect(screen.getByRole("button", { name: "Expand Week 1" })).toHaveAttribute("aria-expanded", "false");
    expect(screen.queryByRole("button", { name: "Barbell Squat" })).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: "Expand Week 1" }));
    expect(screen.getByRole("button", { name: "Barbell Squat" })).toBeInTheDocument();
  });

  it("starts every section expanded on a new visit", async () => {
    mockApi({ ...session, [`GET /programs/${PID}`]: () => ({ body: program() }) });
    const first = renderAt(`/programs/${PID}`);
    await first.user.click(await screen.findByRole("button", { name: "Collapse Week 1" }));
    first.router.dispose();
    renderAt(`/programs/${PID}`);
    expect(await screen.findByRole("button", { name: "Collapse Week 1" })).toHaveAttribute("aria-expanded", "true");
  });
});
