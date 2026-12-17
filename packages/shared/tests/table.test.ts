import { describe, expect, it } from "vitest";
import {
  type Block,
  type BlockExercise,
  COLUMN_TYPES,
  cellError,
  columnSchema,
  exerciseSlug,
  type ExerciseSet,
  linkAnchor,
  performedError,
  programContentSchema,
} from "../src";
import { block, COL, program, SQUAT, uid } from "./fixtures";

const parse = (over: Partial<Block>) =>
  programContentSchema.safeParse(
    program({ weeks: [{ days: [{ type: "TRAINING", blocks: [block(over)] }] }] }),
  );
const check = (over: Partial<Block>) => parse(over).success;
const exercise = (sets: ExerciseSet["values"][], exerciseId = SQUAT): BlockExercise => ({
  exerciseId,
  sets: sets.map((values) => ({ values })),
});
const one = (values: ExerciseSet["values"]) => ({ exercises: [exercise([values])] });
const cell = (column: string, value: number | null) => ({ [column]: { value } });
const base = block().columns;

describe("columns", () => {
  it("has no exercise or sets types", () => {
    expect(COLUMN_TYPES).toEqual(["REPS", "WEIGHT", "PERCENTAGE", "RPE", "RIR", "TIME", "DISTANCE", "POWER"]);
  });
  it("allows a block with none", () => expect(check({ columns: [] })).toBe(true));
  it("rejects duplicate names ignoring case", () => {
    const columns = base.map((c) => (c.type === "RIR" ? { ...c, name: "reps" } : c));
    expect(check({ columns })).toBe(false);
  });
  it("rejects a second column of one type", () => {
    expect(check({ columns: [...base.slice(0, 1), { clientId: uid(20), name: "Reps 2", type: "REPS" }] })).toBe(false);
  });
});

describe("exercises and sets", () => {
  it("needs an exercise", () => expect(check({ exercises: [exercise([{}], "")] })).toBe(false));
  it("rejects a duplicate exercise in a block", () => {
    expect(check({ exercises: [exercise([{}]), exercise([{}])] })).toBe(false);
  });
  it("allows the same exercise in different blocks", () => {
    const blocks = [block({ exercises: [exercise([{}])] }), block({ exercises: [exercise([{}])] })];
    const weeks = [{ days: [{ type: "TRAINING" as const, blocks }] }];
    expect(programContentSchema.safeParse(program({ weeks })).success).toBe(true);
  });
  it("allows 0 to 100 sets and at most 100 exercises", () => {
    expect(check({ exercises: [exercise([])] })).toBe(true);
    expect(check({ exercises: [exercise(Array(100).fill({}))] })).toBe(true);
    expect(check({ exercises: [exercise(Array(101).fill({}))] })).toBe(false);
    const many = Array.from({ length: 101 }, (_, i) => exercise([], uid(1000 + i)));
    expect(check({ exercises: many })).toBe(false);
  });

  it.each([
    [COL.reps, 0],
    [COL.reps, 1.5],
    [COL.pct, 0],
    [COL.weight, -1],
    [COL.rpe, 0.5],
    [COL.rpe, 11],
    [COL.rpe, 7.3],
    [COL.rir, -1],
    [COL.rir, 1.5],
  ])("rejects column %s value %s", (column, value) => {
    expect(check(one(cell(column, value)))).toBe(false);
  });

  it("accepts RPE 7.5 and 105 percent", () => {
    expect(check(one({ ...cell(COL.rpe, 7.5), ...cell(COL.pct, 105), ...cell(COL.weight, 100) }))).toBe(true);
  });

  it("requires a weight with a percentage or RIR, per set", () => {
    expect(check(one(cell(COL.rir, 2)))).toBe(false);
    expect(check(one({ ...cell(COL.rir, 2), ...cell(COL.weight, 60) }))).toBe(true);
    const result = parse({ exercises: [exercise([{ ...cell(COL.pct, 80), ...cell(COL.weight, 80) }, cell(COL.pct, 80)])] });
    expect(result.error?.issues.map((i) => i.path.join("."))).toContain(
      `weeks.0.days.0.blocks.0.exercises.0.sets.1.values.${COL.weight}`,
    );
  });
});

describe("exercise slug", () => {
  it("follows the dataset format", () => {
    expect(exerciseSlug("3/4 Sit-Up")).toBe("3_4_Sit-Up");
    expect(exerciseSlug("Pallof Press (Band)")).toBe("Pallof_Press_Band");
    expect(exerciseSlug("Développé")).toBe("Developpe");
    expect(exerciseSlug("()")).toBeNull();
  });
});

describe("linked weight and percentage", () => {
  it("allows an empty computed percentage only", () => {
    expect(cellError("PERCENTAGE", { value: null, source: "computed" })).toBeNull();
    expect(cellError("PERCENTAGE", { value: null })).toBe("Enter a value.");
  });

  it("no longer keeps a weight binding", () => {
    const column = { clientId: COL.weight, name: "Weight", type: "WEIGHT", boundPercentageColumnClientId: COL.pct };
    expect(columnSchema.parse(column)).not.toHaveProperty("boundPercentageColumnClientId");
  });

  const manual = (value: number) => ({ value, source: "manual" as const });
  const computed = (value: number | null) => ({ value, source: "computed" as const });

  it.each<[string, ExerciseSet["values"], string]>([
    ["both typed", { [COL.pct]: manual(80), [COL.weight]: manual(90) }, "percentage"],
    ["both without a source", { [COL.pct]: { value: 80 }, [COL.weight]: { value: 90 } }, "percentage"],
    ["typed percentage", { [COL.pct]: manual(80), [COL.weight]: computed(80) }, "percentage"],
    ["typed weight", { [COL.pct]: computed(90), [COL.weight]: manual(90) }, "weight"],
    ["no values", {}, "none"],
    ["only computed values", { [COL.weight]: computed(null) }, "none"],
  ])("anchors %s", (_, values, expected) => {
    expect(linkAnchor(block(), { values })).toBe(expected);
  });

  it("has no anchor without both columns", () => {
    const columns = base.filter((c) => c.type !== "PERCENTAGE");
    expect(linkAnchor(block({ columns }), { values: { [COL.weight]: manual(90) } })).toBe("none");
  });
});

describe("time, distance and power cells", () => {
  it("accepts time in whole hundredths of a second up to 999:59.99", () => {
    expect(cellError("TIME", { value: 59_999.99 })).toBeNull();
    expect(cellError("TIME", { value: 0 })).toBeNull();
  });

  it("refuses time that is negative, too large or finer than a hundredth", () => {
    for (const value of [-1, 60_000, 10.555]) {
      expect(cellError("TIME", { value }), String(value)).toBe("Enter a time from 0:00 to 999:59.99.");
    }
  });

  it("refuses negative distance", () => {
    expect(cellError("DISTANCE", { value: -0.01 })).toBe("Distance cannot be negative.");
    expect(cellError("DISTANCE", { value: 400 })).toBeNull();
  });

  it("refuses power that is not a whole number of watts", () => {
    for (const value of [2.5, -1]) {
      expect(cellError("POWER", { value })).toBe("Enter a whole number of watts, 0 or more.");
    }
    expect(cellError("POWER", { value: 250 })).toBeNull();
  });

  it("applies the same rules to performed values", () => {
    expect(performedError("POWER", 2.5)).toBe("Enter a whole number of watts, 0 or more.");
    expect(performedError("TIME", 450)).toBeNull();
  });
});
