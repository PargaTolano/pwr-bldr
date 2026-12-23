import { describe, expect, it } from "vitest";
import { lineTicks, rpeTicks, zeroTicks } from "../src/lib/chartTicks";

describe("chart ticks as drawn (T094)", () => {
  it("counts from zero in at most four steps", () => {
    expect(zeroTicks(14.1)).toEqual([0, 4, 8, 12, 16]);
    expect(zeroTicks(4.6)).toEqual([0, 2, 4, 6]);
    expect(zeroTicks(55)).toEqual([0, 15, 30, 45, 60]);
    expect(zeroTicks(45, "count")).toEqual([0, 12, 24, 36, 48]);
    expect(zeroTicks(0.3)).toEqual([0, 0.08, 0.16, 0.24, 0.32]);
    expect(zeroTicks(2, "count")).toEqual([0, 1, 2]);
    expect(zeroTicks(0)).toEqual([0, 1]);
  });

  it("uses clock steps for time", () => {
    expect(zeroTicks(100, "time")).toEqual([0, 30, 60, 90, 120]);
  });

  it("frames the 1RM line with room for its label", () => {
    expect(lineTicks(104, 118.4)).toEqual([100, 105, 110, 115, 120, 125]);
    expect(lineTicks(Infinity, -Infinity)).toEqual([0, 1]);
  });

  it("shows RPE from 5, or lower when the data is", () => {
    expect(rpeTicks(6.2)).toEqual([5, 6, 7, 8, 9, 10]);
    expect(rpeTicks(3.5)[0]).toBe(3);
  });
});
