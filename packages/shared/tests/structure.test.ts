import { describe, expect, it } from "vitest";
import { feedbackInput, programContentSchema, shareInput, type Weekday } from "../src";
import { block, COL, program, SQUAT, uid } from "./fixtures";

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

describe("set feedback", () => {
  const withSet = (set: Record<string, unknown>) =>
    program({
      weeks: [
        {
          days: [
            {
              type: "TRAINING",
              blocks: [block({ exercises: [{ exerciseId: SQUAT, sets: [{ values: {}, ...set }] }] })],
            },
          ],
        },
      ],
    });
  const errors = (set: Record<string, unknown>) => {
    const result = programContentSchema.safeParse(withSet(set));
    return result.success ? [] : result.error.issues.map((issue) => issue.message);
  };

  it("accepts statuses, notes and performed values", () => {
    expect(errors({ status: "ATTEMPTED", notes: "failed last rep", performed: { [COL.reps]: 4 } })).toEqual([]);
  });

  it("limits notes to 500 characters", () => {
    expect(errors({ notes: "x".repeat(500) })).toEqual([]);
    expect(errors({ notes: "x".repeat(501) })).toEqual(["Use at most 500 characters."]);
  });

  it("rejects performed values of unknown columns", () => {
    expect(errors({ performed: { [uid(999)]: 4 } })).toEqual(["Unknown column."]);
  });

  it("applies the column rules to performed values", () => {
    expect(errors({ performed: { [COL.rpe]: 10.5 } })).toEqual(["RPE must be 1 to 10, in steps of 0.5."]);
    expect(errors({ performed: { [COL.reps]: 2.5 } })).toEqual(["Enter a whole number of 1 or more."]);
  });
});

describe("feedback and share input", () => {
  it("needs at least one change", () => {
    expect(feedbackInput.safeParse({ version: 1 }).success).toBe(false);
    expect(feedbackInput.safeParse({ version: 1, status: "COMPLETED" }).success).toBe(true);
  });

  it("normalises the recipient email", () => {
    expect(shareInput.parse({ email: " Ana@Example.com ", level: "TRAINEE" }).email).toBe("ana@example.com");
  });
});
