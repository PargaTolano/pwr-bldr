import { describe, expect, it } from "vitest";
import {
  type Column,
  feedbackFields,
  feedbackInput,
  programContentSchema,
  shareInput,
  tagKey,
  type Weekday,
} from "../src";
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

describe("failure reason and set notes (004)", () => {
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

  it("accepts set notes with any status", () => {
    expect(errors({ status: "COMPLETED", notes: "felt strong" })).toEqual([]);
    expect(errors({ status: "PENDING", notes: "warm-up" })).toEqual([]);
  });

  it("limits failure reason and set notes to 500 characters each", () => {
    expect(errors({ failureReason: "x".repeat(501) })).toEqual(["Use at most 500 characters."]);
    expect(errors({ notes: "x".repeat(501) })).toEqual(["Use at most 500 characters."]);
  });

  it("reads a missing failure reason and set notes as empty", () => {
    const set = withSet({}).weeks[0]!.days[0]!.blocks[0]!.exercises[0]!.sets[0]!;
    expect(feedbackFields(set)).toMatchObject({ status: "PENDING", failureReason: "", notes: "" });
  });

  it("keys the failure reason and notes apart in feedback fields", () => {
    const set = { id: uid(50), values: {}, status: "ATTEMPTED" as const, failureReason: "bar", notes: "tired" };
    expect(feedbackFields(set)).toMatchObject({ failureReason: "bar", notes: "tired" });
  });

  it("accepts a feedback change that only sets notes", () => {
    expect(feedbackInput.safeParse({ version: 1, notes: "felt strong" }).success).toBe(true);
  });

  it("accepts the time, distance and power column types", () => {
    const types: Column["type"][] = ["TIME", "DISTANCE", "POWER"];
    for (const type of types) {
      const withColumn = program({ weeks: [{ days: [{ type: "TRAINING", blocks: [block({ columns: [{ clientId: uid(60), name: type, type }] })] }] }] });
      expect(programContentSchema.safeParse(withColumn).success).toBe(true);
    }
  });

  it("allows at most eight columns in a block", () => {
    const columns = Array.from({ length: 9 }, (_, i) => ({ clientId: uid(70 + i), name: `Col ${i}`, type: "REPS" as const }));
    expect(ok(program({ weeks: [{ days: [{ type: "TRAINING", blocks: [block({ columns })] }] }] }))).toBe(false);
  });
});

describe("empty 1RMs (FR-030)", () => {
  const percentageOnly = (values: Record<string, unknown>, over: Partial<Parameters<typeof block>[0]> = {}) =>
    program({
      oneRepMaxes: [{ exerciseId: SQUAT, value: null }],
      weeks: [{ days: [{ type: "TRAINING", blocks: [block({ exercises: [{ exerciseId: SQUAT, sets: [{ values }] }], ...over } as never)] }] }],
    });
  const set = { [COL.pct]: { value: 75, source: "manual" }, [COL.weight]: { value: null, source: "computed" } };

  it("accepts a listed lift without a 1RM", () => {
    expect(ok(program({ oneRepMaxes: [{ exerciseId: SQUAT, value: null }] }))).toBe(true);
  });

  it("accepts a percentage without weight for a lift listed without a 1RM", () => {
    expect(ok(percentageOnly(set))).toBe(true);
  });

  it("still rejects it when the lift is not listed", () => {
    expect(ok({ ...percentageOnly(set), oneRepMaxes: [] })).toBe(false);
  });

  it("still rejects it when the block has no weight column", () => {
    const noWeight = percentageOnly({ [COL.pct]: { value: 75, source: "manual" } }, {
      columns: [{ clientId: COL.pct, name: "%1RM", type: "PERCENTAGE" }],
    });
    expect(ok(noWeight)).toBe(false);
  });

  it("still rejects a RIR without weight and without a percentage", () => {
    expect(ok(percentageOnly({ [COL.rir]: { value: 2 } }))).toBe(false);
  });
});

describe("description and tags", () => {
  const withTags = (tags: string[]) => ok({ ...program(), tags });

  it("limits the description to 160 characters after trimming", () => {
    expect(ok({ ...program(), description: `  ${"x".repeat(160)}  ` })).toBe(true);
    expect(ok({ ...program(), description: "x".repeat(161) })).toBe(false);
    expect(programContentSchema.parse({ ...program(), description: "  Hi  " }).description).toBe("Hi");
  });

  it("limits tags to 5 of 1 to 24 characters without commas", () => {
    expect(withTags(["a", "b", "c", "d", "x".repeat(24)])).toBe(true);
    expect(withTags(["a", "b", "c", "d", "e", "f"])).toBe(false);
    expect(withTags(["x".repeat(25)])).toBe(false);
    expect(withTags(["   "])).toBe(false);
    expect(withTags(["upper,lower"])).toBe(false);
  });

  it("rejects the same tag twice, ignoring case and spaces", () => {
    expect(tagKey("  Full   Body ")).toBe("full body");
    expect(withTags(["Full body", " full  BODY "])).toBe(false);
  });
});
