import { fireEvent, screen, waitFor, within } from "@testing-library/react";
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
      const partner =
        r.anchor === "percentage" ? { weight: max ? (max * r.percentage) / 100 : null }
        : r.anchor === "weight" ? { percentage: max ? Math.round((r.weight / max) * 1000) / 10 : null }
        : {};
      const rpe = r.rpeMode === "computed" ? { rpe: max ? 7 : null } : {};
      return { key: r.key, ...partner, ...rpe, ...(max ? {} : { missingOneRepMax: true }) };
    }),
  },
});
const WEIGHT = `Weight, ${OF}`;
const PERCENT = `%1RM, ${OF}`;
const RPE = `RPE, ${OF}`;
const max100 = { oneRepMaxes: [{ exerciseId: SQUAT, exerciseName: "Barbell Squat", value: 100 }] };

describe("calculations", () => {
  it("shows a missing 1RM, then computes the weight once it is set", async () => {
    const { user } = await openEditor(withExercises(squat({})), { "POST /calc/preview": preview });
    await user.type(screen.getByLabelText(`%1RM, ${OF}`), "80");
    // The weight cell shows a dash described as a missing 1RM; the 1RM is set from the panel (research R6).
    expect(await screen.findByText(/^1RM missing/)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Save changes" })).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Set 1RM for Barbell Squat" }));
    const dialog = screen.getByRole("dialog");
    await user.type(within(dialog).getByLabelText("One rep max (kg)"), "100");
    await user.click(within(dialog).getByRole("button", { name: "Use this 1RM" }));
    await waitFor(() => expect(screen.getByLabelText(WEIGHT)).toHaveValue(80));
    expect(screen.getByRole("button", { name: "Save changes" })).toBeEnabled();
  });

  it("marks computed RPE and keeps a manual one after the 1RM changes", async () => {
    const saved = withExercises(
      squat({ [uid(3)]: { value: 80 }, [uid(4)]: { value: 80, source: "computed" } }),
      { oneRepMaxes: [{ exerciseId: SQUAT, exerciseName: "Barbell Squat", value: 100 }] },
    );
    const { user } = await openEditor(saved, { "POST /calc/preview": preview });
    await user.click(screen.getByRole("button", { name: `Return to automatic, ${OF}` }));
    await waitFor(() => expect(screen.getByLabelText(RPE)).toHaveValue(7));
    // Calculated values carry the description "Calculated" (research R6).
    expect(screen.getAllByText("Calculated").length).toBe(2);
    // Typing a value makes it manual. Set in one step: clearing first would return the cell to
    // automatic, and the calculated 7 could arrive before the typing.
    fireEvent.change(screen.getByLabelText(RPE), { target: { value: "6" } });
    await user.click(screen.getByRole("button", { name: "Set 1RM for Barbell Squat" }));
    const dialog = screen.getByRole("dialog");
    const field = within(dialog).getByLabelText("One rep max (kg)");
    await user.clear(field);
    await user.type(field, "120");
    await user.click(within(dialog).getByRole("button", { name: "Use this 1RM" }));
    await waitFor(() => expect(screen.getByLabelText(WEIGHT)).toHaveValue(96));
    expect(screen.getByLabelText(RPE)).toHaveValue(6);
  });

  it("calculates whichever of weight and percentage was not typed", async () => {
    const { user } = await openEditor(withExercises(squat({}), max100), { "POST /calc/preview": preview });
    await user.type(screen.getByLabelText(WEIGHT), "85");
    await waitFor(() => expect(screen.getByLabelText(PERCENT)).toHaveValue(85));
    expect(screen.getAllByText("Calculated").length).toBe(1);
    await user.clear(screen.getByLabelText(PERCENT));
    expect(screen.getByLabelText(WEIGHT)).toHaveValue(null);
    await user.type(screen.getByLabelText(PERCENT), "70");
    await waitFor(() => expect(screen.getByLabelText(WEIGHT)).toHaveValue(70));
  });

  it("calculates RPE by default and returns to it when a typed one is cleared", async () => {
    const { user } = await openEditor(withExercises(squat({}), max100), { "POST /calc/preview": preview });
    await user.click(screen.getByRole("button", { name: "Add set to Barbell Squat" }));
    const second = screen.getByLabelText("RPE, Barbell Squat, set 2");
    await waitFor(() => expect(second).toHaveValue(7));
    await user.clear(second);
    await waitFor(() => expect(second).toHaveValue(7));
    expect(screen.queryByRole("button", { name: "Calculate RPE, Barbell Squat, set 2" })).not.toBeInTheDocument();
  });

  it("gives every set a calculated RPE when the column is added", async () => {
    const saved = withExercises(squat({}), max100);
    const target = saved.weeks[0]!.days[0]!.blocks[0]!;
    target.columns = target.columns.filter((c) => c.type !== "RPE");
    const { user } = await openEditor(saved, { "POST /calc/preview": preview });
    await user.click(screen.getByRole("button", { name: "Table columns" }));
    await user.click(screen.getByRole("button", { name: "Add column" }));
    const dialog = screen.getByRole("dialog");
    expect(within(dialog).queryByRole("checkbox", { name: /calculat/i })).not.toBeInTheDocument();
    await user.type(within(dialog).getByLabelText("Column name"), "RPE");
    await user.selectOptions(within(dialog).getByLabelText("Data type"), "RPE");
    await user.click(within(dialog).getByRole("button", { name: "Add column" }));
    await waitFor(() => expect(screen.getByLabelText(RPE)).toHaveValue(7));
  });

  it("keeps the values of a column when its partner is removed", async () => {
    const saved = withExercises(
      squat({ [uid(3)]: { value: 80, source: "manual" }, [uid(4)]: { value: 80, source: "computed" } }),
      max100,
    );
    const { user } = await openEditor(saved, { "POST /calc/preview": preview });
    await user.click(screen.getByRole("button", { name: "Table columns" }));
    await user.click(screen.getByRole("checkbox", { name: "Show %1RM" }));
    await user.click(within(screen.getByRole("alertdialog")).getByRole("button", { name: "Remove column" }));
    expect(screen.getByLabelText(WEIGHT)).toHaveValue(80);
    expect(screen.queryByText("auto")).not.toBeInTheDocument();
  });
});
