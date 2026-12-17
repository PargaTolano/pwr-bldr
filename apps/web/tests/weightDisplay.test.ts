import { describe, expect, it } from "vitest";
import { displayWeight, parseWeight } from "../src/lib/weightDisplay";

describe("displayWeight (004 FR-028 to FR-030a)", () => {
  it("rounds a computed kg weight to the viewer's step and keeps the exact value", () => {
    expect(displayWeight(106.5, "kg", true, 2.5)).toEqual({ text: "107.5", exact: "106.5", rounded: true });
  });

  it("rounds in lbs using the lbs value", () => {
    expect(displayWeight(106.5, "lbs", true, 5)).toEqual({ text: "235", exact: "234.8", rounded: true });
  });

  it("reports no rounding when the weight already sits on the step", () => {
    expect(displayWeight(105, "kg", true, 2.5)).toMatchObject({ text: "105", rounded: false });
  });

  it("shows one decimal for computed values and two for typed ones without a step", () => {
    expect(displayWeight(106.456, "kg", true).text).toBe("106.5");
    expect(displayWeight(106.456, "kg", false).text).toBe("106.46");
    expect(displayWeight(106.5, "kg", false)).toEqual({ text: "106.5", exact: "106.5", rounded: false });
  });
});

describe("parseWeight (004 FR-029)", () => {
  it("rounds a typed value to the step before storing it", () => {
    expect(parseWeight("101", "kg", 5)).toEqual({ kg: 100 });
    expect(parseWeight("102.5", "kg", 5)).toEqual({ kg: 105 });
  });

  it("converts a typed lbs value to kg", () => {
    const parsed = parseWeight("225", "lbs");
    expect("kg" in parsed && parsed.kg).toBeCloseTo(102.0582, 4);
  });

  it("rejects negative and empty input", () => {
    expect(parseWeight("-1", "kg")).toEqual({ error: "Weight cannot be negative." });
    expect(parseWeight("", "kg")).toEqual({ error: "Enter a number." });
  });
});
