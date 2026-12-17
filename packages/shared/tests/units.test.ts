import { describe, expect, it } from "vitest";
import {
  defaultUnits,
  displayPreferences,
  fromKg,
  fromMeters,
  roundToStep,
  toKg,
  toMeters,
} from "../src/schemas/units";

/** The display precision of a value: two decimals, as shown to users (FR-012). */
const shown = (value: number) => Math.round(value * 100) / 100;

describe("weight conversion", () => {
  it("reads every entered value back exactly in the same unit (lbs)", () => {
    for (let v = 0; v <= 1000; v += 0.01) {
      const entered = Math.round(v * 100) / 100;
      expect(shown(fromKg(toKg(entered, "lbs"), "lbs"))).toBe(entered);
    }
  });

  it("reads every entered value back exactly in the same unit (kg)", () => {
    for (let v = 0; v <= 1000; v += 0.01) {
      const entered = Math.round(v * 100) / 100;
      expect(shown(fromKg(toKg(entered, "kg"), "kg"))).toBe(entered);
    }
  });

  it("shows 100 kg as 220.46 lbs", () => {
    expect(shown(fromKg(100, "lbs"))).toBe(220.46);
  });

  it("stores kg unchanged", () => {
    expect(toKg(102.5, "kg")).toBe(102.5);
  });
});

describe("distance conversion", () => {
  it("reads every entered value back exactly in the same unit (0 to 1000)", () => {
    for (const unit of ["m", "yd", "ft", "in"] as const) {
      for (let v = 0; v <= 1000; v += 0.01) {
        const entered = Math.round(v * 100) / 100;
        expect(shown(fromMeters(toMeters(entered, unit), unit))).toBe(entered);
      }
    }
  });

  it("converts 400 yd to 365.76 m", () => {
    expect(shown(toMeters(400, "yd"))).toBe(365.76);
  });

  it("shows 365.76 m as 1200 ft", () => {
    expect(shown(fromMeters(365.76, "ft"))).toBe(1200);
  });

  it("shows 365.76 m as 14400 in", () => {
    expect(shown(fromMeters(365.76, "in"))).toBe(14400);
  });
});

describe("rounding to a step", () => {
  it("rounds to the nearest step", () => {
    expect(roundToStep(106.5, 2.5)).toBe(107.5);
    expect(roundToStep(101, 5)).toBe(100);
  });

  it("rounds exact ties up", () => {
    expect(roundToStep(102.5, 5)).toBe(105);
  });

  it("keeps values that are already on the step", () => {
    expect(roundToStep(107.5, 2.5)).toBe(107.5);
  });
});

describe("display preferences", () => {
  it("defaults to no rounding when empty", () => {
    expect(displayPreferences.parse({})).toEqual({ rounding: {} });
  });

  it("rejects an unknown weight unit", () => {
    expect(displayPreferences.safeParse({ weightUnit: "stone" }).success).toBe(false);
  });

  it("rejects a rounding step that is not offered", () => {
    const blockId = "2f6c3a8e-9d1b-4c7a-8e2f-1a2b3c4d5e6f";
    expect(displayPreferences.safeParse({ rounding: { [blockId]: 3 } }).success).toBe(false);
  });

  it("uses metric defaults for metric programs and imperial defaults otherwise", () => {
    expect(defaultUnits("METRIC")).toEqual({ weight: "kg", distance: "m" });
    expect(defaultUnits("IMPERIAL")).toEqual({ weight: "lbs", distance: "yd" });
  });
});
