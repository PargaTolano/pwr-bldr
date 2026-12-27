import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockApi, openEditor, PID, program, renderAt, session, SQUAT, uid, withExercises } from "./helpers";

// Narrow-screen rules (FR-030, FR-031) are CSS classes that hide or shorten content below the md breakpoint.
describe("narrow screens (FR-030, FR-031)", () => {
  it("hides the day progress pill, summaries and the block rounding pill below md", async () => {
    await openEditor(withExercises([{ id: uid(30), exerciseId: SQUAT, exerciseName: "Barbell Squat", sets: [{ id: uid(40), values: {}, status: "COMPLETED" }] }]));
    const day = screen.getByRole("region", { name: "Day 1" });
    expect(within(day).getByText("1/1 sets").closest("[data-slot=badge]")).toHaveClass("max-md:hidden");
    expect(screen.getByText("1 training day · 1 set")).toHaveClass("max-md:hidden");
    expect(screen.getByRole("button", { name: /^Rounding: / }).parentElement).toHaveClass("max-md:hidden");
  });

  it("keeps card action buttons named when their labels are visually hidden, below 1024 px", async () => {
    await openEditor(program());
    expect(screen.getByRole("button", { name: "Duplicate Week 1" })).toBeInTheDocument();
    const duplicateWeek = screen.getByRole("button", { name: "Duplicate Week 1" });
    expect(within(duplicateWeek).getByText("Duplicate week")).toHaveClass("max-lg:sr-only");
  });

  it("keeps each set table in a horizontally scrolling region", async () => {
    mockApi({ ...session, [`GET /programs/${PID}`]: () => ({ body: withExercises([{ id: uid(30), exerciseId: SQUAT, exerciseName: "Barbell Squat", sets: [{ id: uid(40), values: {} }] }]) }) });
    renderAt(`/programs/${PID}`);
    const region = await screen.findByRole("region", { name: "Sets for Barbell Squat" });
    expect(region).toHaveClass("overflow-x-auto");
  });

  it("swaps the account rail for tabs below md", async () => {
    mockApi(session);
    renderAt("/account/security");
    const tabs = await screen.findByRole("navigation", { name: "Account sections" });
    expect(tabs).toHaveClass("md:hidden");
    expect(screen.getByRole("navigation", { name: "Account" }).parentElement).toHaveClass("max-md:hidden");
  });
});
