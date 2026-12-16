import { screen, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { openEditor, SQUAT, uid, withExercises } from "./helpers";

type Values = Record<string, { value: number | null; source?: "manual" | "computed"; missingOneRepMax?: boolean }>;

const squat = (values: Values) => [
  { id: uid(30), exerciseId: SQUAT, exerciseName: "Barbell Squat", sets: [{ id: uid(40), values: { [uid(2)]: { value: 5 }, ...values } }] },
];
const OF = "Barbell Squat, set 1";

const preview = (body: any) => ({
  body: {
    results: body.rows.map((r: any) => {
      const max = body.oneRepMaxes[0]?.value;
      return max
        ? { key: r.key, weight: (max * r.percentage) / 100, rpe: r.rpeMode === "computed" ? 7 : undefined }
        : { key: r.key, weight: null, missingOneRepMax: true };
    }),
  },
});

describe("calculations", () => {
  it("shows a missing 1RM, then computes the weight once it is set", async () => {
    const { user } = await openEditor(withExercises(squat({})), { "POST /calc/preview": preview });
    await user.type(screen.getByLabelText(`%1RM, ${OF}`), "80");
    expect(await screen.findByText("1RM missing")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Set 1RM" }));
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByLabelText("One rep max (kg)"), "100");
    await user.click(within(dialog).getByRole("button", { name: "Use this 1RM" }));
    expect(await screen.findByText("80")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save" })).toBeEnabled();
  });

  it("marks computed RPE and keeps a manual one after the 1RM changes", async () => {
    const saved = withExercises(
      squat({ [uid(3)]: { value: 80 }, [uid(4)]: { value: 80, source: "computed" } }),
      { oneRepMaxes: [{ exerciseId: SQUAT, exerciseName: "Barbell Squat", value: 100 }] },
    );
    const { user } = await openEditor(saved, { "POST /calc/preview": preview });
    await user.click(screen.getByRole("button", { name: `Calculate RPE, ${OF}` }));
    expect(await screen.findByText("@7")).toBeInTheDocument();
    expect(screen.getAllByText("auto").length).toBe(2);
    await user.click(screen.getByRole("button", { name: `Enter RPE by hand, ${OF}` }));
    await user.click(screen.getByRole("button", { name: "Set 1RM for Barbell Squat" }));
    const dialog = screen.getByRole("dialog");
    const field = within(dialog).getByLabelText("One rep max (kg)");
    await user.clear(field);
    await user.type(field, "120");
    await user.click(within(dialog).getByRole("button", { name: "Use this 1RM" }));
    expect(await screen.findByText("96")).toBeInTheDocument();
    expect(screen.getByLabelText(`RPE, ${OF}`)).toHaveValue(7);
  });
});
