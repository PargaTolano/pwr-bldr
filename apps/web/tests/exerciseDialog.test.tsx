import { fireEvent, screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { mockApi, PID, PLANK, renderAt, session, uid, withExercises } from "./helpers";

const exercises = [{ id: uid(30), exerciseId: PLANK, exerciseName: "Plank", sets: [] }];

async function openDialog(equipment: string | null) {
  mockApi({
    ...session,
    [`GET /programs/${PID}`]: () => ({ body: withExercises(exercises) }),
    [`GET /exercises/${PLANK}`]: () => ({
      body: { id: PLANK, name: "Plank", instructions: ["Hold still"], images: ["/api/exercise-images/Plank/0.jpg"], equipment },
    }),
  });
  const { user } = renderAt(`/programs/${PID}`);
  await user.click(await screen.findByRole("button", { name: "Plank" }));
  const dialog = screen.getByRole("dialog");
  await within(dialog).findByText("Hold still");
  return dialog;
}

describe("exercise dialog", () => {
  it("shows name, equipment tag, images, then instructions", async () => {
    const dialog = await openDialog("barbell");
    const text = dialog.textContent ?? "";
    expect(text.indexOf("Plank")).toBeLessThan(text.indexOf("barbell"));
    expect(text.indexOf("barbell")).toBeLessThan(text.indexOf("Hold still"));
    const image = within(dialog).getByRole("img");
    const instructions = within(dialog).getByRole("heading", { name: "Instructions" });
    expect(image.compareDocumentPosition(instructions) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(within(dialog).queryByRole("heading", { name: "Equipment" })).not.toBeInTheDocument();
  });

  it.each([null, "body only"])("says no equipment is required for %s", async (equipment) => {
    const dialog = await openDialog(equipment);
    expect(within(dialog).getByText("No equipment required")).toBeInTheDocument();
  });

  it("shows a placeholder for a failed image", async () => {
    const dialog = await openDialog("barbell");
    fireEvent.error(within(dialog).getByRole("img"));
    expect(within(dialog).getByText("Image unavailable")).toBeInTheDocument();
  });
});
