import { calculateAllFormulas } from "@finegym/fitness-calc";
import { describe, expect, it } from "vitest";
import { computeRow } from "../src/lib/calc/computeRow";
import { estimateOneRepMax } from "../src/lib/calc/oneRepMax";
import { computeRpe } from "../src/lib/calc/rpe";
import { kgToLbs, lbsToKg } from "../src/lib/calc/units";
import { workingWeight } from "../src/lib/calc/workingWeight";

describe("one rep max", () => {
  it("is the mean of the seven formulas", () => {
    const formulas = Object.values(calculateAllFormulas(90, 5));
    expect(formulas).toHaveLength(7);
    expect(estimateOneRepMax(90, 5).oneRepMax).toBeCloseTo(formulas.reduce((a, b) => a + b) / 7, 1);
    // Kept to four decimals in kg (004 research R3).
    expect(estimateOneRepMax(90, 5).oneRepMax).toBeCloseTo(103.9, 1);
  });
  it("accepts 1 to 20 reps only", () => {
    expect(() => estimateOneRepMax(90, 0)).toThrow();
    expect(() => estimateOneRepMax(90, 21)).toThrow();
  });
});

describe("working weight", () => {
  // Unrounded to four decimals: the one-decimal display rounding happens in the viewer's unit.
  it.each([[100, 80, 80], [100, 82.5, 82.5], [100, 105, 105], [142.5, 70, 99.75]])(
    "%s at %s%% is %s",
    (max, percentage, expected) => expect(workingWeight(max, percentage)).toBe(expected),
  );
});

describe("rpe", () => {
  it("is 10 minus reps in reserve, clamped to 1..10", () => {
    expect(computeRpe(120, 100, 6)).toBe(10);
    expect(computeRpe(120, 100, 4)).toBe(8);
    expect(computeRpe(120, 100, 20)).toBe(10);
    expect(computeRpe(200, 20, 1)).toBe(1);
    expect(computeRpe(100, 110, 1)).toBe(10);
  });
  it("needs a 1RM", () => {
    expect(computeRow({ anchor: "none", weight: 100, reps: 5, rpeMode: "computed" })).toEqual({ rpe: null, missingOneRepMax: true });
  });
});

describe("linked weight and percentage", () => {
  const row = (input: Partial<Parameters<typeof computeRow>[0]>) =>
    computeRow({ oneRepMax: 100, anchor: "none", rpeMode: "none", ...input });

  it("calculates the other value from the typed one", () => {
    expect(row({ anchor: "percentage", percentage: 80 })).toEqual({ weight: 80 });
    expect(row({ anchor: "weight", weight: 85 })).toEqual({ percentage: 85 });
    expect(row({ oneRepMax: 110, anchor: "weight", weight: 77 })).toEqual({ percentage: 70 });
  });

  it("gives no percentage for a weight of 0", () => {
    expect(row({ anchor: "weight", weight: 0 })).toEqual({ percentage: null });
  });

  it("reports a missing 1RM", () => {
    expect(row({ oneRepMax: undefined, anchor: "percentage", percentage: 80 })).toEqual({ weight: null, missingOneRepMax: true });
    expect(row({ oneRepMax: undefined, anchor: "weight", weight: 80 })).toEqual({ percentage: null, missingOneRepMax: true });
  });

  it("calculates RPE from the resolved weight", () => {
    const rpe = computeRpe(100, 80, 5);
    expect(row({ anchor: "percentage", percentage: 80, reps: 5, rpeMode: "computed" }).rpe).toBe(rpe);
    expect(row({ anchor: "weight", weight: 80, reps: 5, rpeMode: "computed" }).rpe).toBe(rpe);
  });
});

describe("units (R-11)", () => {
  it("gives equivalent results in kg and lbs", () => {
    for (const max of [60, 100, 182.5, 260]) {
      for (const percentage of [50, 72.5, 90, 105]) {
        const kg = workingWeight(max, percentage);
        const lbs = workingWeight(kgToLbs(max), percentage);
        expect(Math.abs(lbsToKg(lbs) - kg)).toBeLessThanOrEqual(0.1);
      }
      // 78% stays clear of a rounding boundary (80% is exactly 7.5 reps, where the
      // library's 2-decimal unit conversion can tip the estimate by one).
      expect(computeRpe(kgToLbs(max), kgToLbs(max * 0.78), 3)).toBe(computeRpe(max, max * 0.78, 3));
    }
  });
});
