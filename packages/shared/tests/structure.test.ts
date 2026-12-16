import { describe, expect, it } from "vitest";
import { programContentSchema, type Weekday } from "../src";
import { block, program } from "./fixtures";

const ok = (value: unknown) => programContentSchema.safeParse(value).success;
const weekdays = (days: (Weekday | null)[]) =>
  program({
    dayLabeling: "WEEKDAYS",
    weeks: [{ days: days.map((weekday) => ({ type: "REST" as const, weekday, blocks: [] })) }],
  });

describe("program structure", () => {
  it("accepts a valid program", () => expect(ok(program())).toBe(true));

  it("requires a block title", () => {
    const weeks = [{ days: [{ type: "TRAINING" as const, blocks: [block({ title: "  " })] }] }];
    expect(ok(program({ weeks }))).toBe(false);
  });

  it("rejects blocks on a rest day", () => {
    const weeks = [{ days: [{ type: "REST" as const, blocks: [block()] }] }];
    expect(ok(program({ weeks }))).toBe(false);
  });

  it("requires increasing, unrepeated weekdays", () => {
    expect(ok(weekdays(["MON", "WED", "SUN"]))).toBe(true);
    expect(ok(weekdays([null]))).toBe(false);
    expect(ok(weekdays(["WED", "MON"]))).toBe(false);
    expect(ok(weekdays(["MON", "MON"]))).toBe(false);
  });

  it("rejects weekdays on numbered programs", () => {
    const weeks = [{ days: [{ type: "REST" as const, weekday: "MON" as const, blocks: [] }] }];
    expect(ok(program({ weeks }))).toBe(false);
  });
});
