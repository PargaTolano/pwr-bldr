import type { ProgramContent } from "@pwr-bldr/shared";
import { cleanup, screen, waitFor } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { block, openEditor, program, SQUAT, uid } from "./helpers";

const OF = "Barbell Squat, set 1";
const KEY = "pwr-bldr:display:u";

/** A metric program with one weight set to the given kg. */
function withWeight(kg: number): ProgramContent {
  const b = block({
    columns: [{ clientId: uid(4), name: "Weight", type: "WEIGHT" }],
    exercises: [{ id: uid(30), exerciseId: SQUAT, exerciseName: "Barbell Squat", sets: [{ id: uid(40), values: { [uid(4)]: { value: kg, source: "manual" } } }] }],
  });
  return program({ weeks: [{ id: uid(20), days: [{ id: uid(21), type: "TRAINING", blocks: [b] }] }] });
}

describe("display units (004 FR-007 to FR-011)", () => {
  it("shows weights in lbs after choosing lbs, and stores the choice on this device only", async () => {
    const { user, calls } = await openEditor(withWeight(100));
    await user.selectOptions(screen.getByLabelText("Weight unit"), "lbs");
    await waitFor(() => expect(screen.getByLabelText(`Weight, ${OF}`)).toHaveValue(220.46));
    expect(JSON.parse(window.localStorage.getItem(KEY) ?? "null")).toMatchObject({ weightUnit: "lbs" });
    expect(calls.filter((c) => !c.startsWith("GET "))).toEqual([]);
  });

  it("keeps lbs on another visit", async () => {
    const first = await openEditor(withWeight(100));
    await first.user.selectOptions(screen.getByLabelText("Weight unit"), "lbs");
    cleanup();
    await openEditor(withWeight(100));
    await waitFor(() => expect(screen.getByLabelText(`Weight, ${OF}`)).toHaveValue(220.46));
  });

  it("falls back to the defaults when the stored choice is invalid", async () => {
    window.localStorage.setItem(KEY, JSON.stringify({ weightUnit: "stone" }));
    await openEditor(withWeight(100));
    await waitFor(() => expect(screen.getByLabelText(`Weight, ${OF}`)).toHaveValue(100));
  });

  it("updates the display when another tab changes the choice", async () => {
    await openEditor(withWeight(100));
    window.localStorage.setItem(KEY, JSON.stringify({ weightUnit: "lbs", rounding: {} }));
    window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
    await waitFor(() => expect(screen.getByLabelText(`Weight, ${OF}`)).toHaveValue(220.46));
  });
});
