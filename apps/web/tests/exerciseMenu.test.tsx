import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockApi, openEditor, PID, renderAt, session, SQUAT, uid, withExercises } from "./helpers";

const squat = [{ id: uid(30), exerciseId: SQUAT, exerciseName: "Barbell Squat", sets: [] }];

describe("exercise More menu (FR-018a)", () => {
  // "Change exercise" is the mobile place of the header's Change button (research R6); CSS hides it from 768 px.
  it("offers exactly Change exercise, Exercise details and Remove exercise in editing mode", async () => {
    const { user } = await openEditor(withExercises(squat));
    await user.click(screen.getByRole("button", { name: "More actions for Barbell Squat" }));
    const items = (await screen.findAllByRole("menuitem")).map((item) => item.textContent);
    expect(items).toEqual(["Change exercise", "Exercise details", "Remove exercise"]);
  });

  it("removes the exercise from the draft through the menu", async () => {
    const { user } = await openEditor(withExercises(squat));
    await user.click(screen.getByRole("button", { name: "More actions for Barbell Squat" }));
    await user.click(await screen.findByRole("menuitem", { name: "Remove exercise" }));
    expect(screen.queryByRole("group", { name: "Barbell Squat" })).not.toBeInTheDocument();
  });

  it("opens the exercise details dialog from the menu", async () => {
    mockApi({
      ...session,
      [`GET /programs/${PID}`]: () => ({ body: withExercises(squat) }),
      [`GET /exercises/${SQUAT}`]: () => ({ body: { id: SQUAT, name: "Barbell Squat", equipment: "barbell", custom: false, instructions: [], images: [] } }),
    });
    const { user } = renderAt(`/programs/${PID}`);
    await user.click(await screen.findByRole("button", { name: "Edit" }));
    await user.click(screen.getByRole("button", { name: "More actions for Barbell Squat" }));
    await user.click(await screen.findByRole("menuitem", { name: "Exercise details" }));
    expect(await screen.findByRole("dialog")).toBeInTheDocument();
  });

  it("is not shown in viewing mode", async () => {
    mockApi({ ...session, [`GET /programs/${PID}`]: () => ({ body: withExercises(squat) }) });
    renderAt(`/programs/${PID}`);
    expect(await screen.findByRole("button", { name: "Barbell Squat" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /More actions for/ })).not.toBeInTheDocument();
  });

  it("keeps Remove on an empty exercise header", async () => {
    await openEditor(withExercises([{ id: uid(31), exerciseId: "", exerciseName: undefined, sets: [] }]));
    expect(screen.getByRole("button", { name: "Remove new exercise" })).toBeInTheDocument();
    expect(within(screen.getByRole("group", { name: "New exercise" })).queryByRole("button", { name: /More actions/ })).not.toBeInTheDocument();
  });
});
