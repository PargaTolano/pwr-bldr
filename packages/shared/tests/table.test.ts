import { describe, expect, it } from "vitest";
import { programContentSchema, type Block, type Row } from "../src";
import { block, COL, program, uid } from "./fixtures";

const check = (over: Partial<Block>) =>
  programContentSchema.safeParse(
    program({ weeks: [{ days: [{ type: "TRAINING", blocks: [block(over)] }] }] }),
  ).success;
const row = (values: Row["values"], exerciseId = "Barbell_Squat"): Row => ({ exerciseId, values });
const cell = (column: string, value: number | null) => ({ [column]: { value } });
const base = block().columns;

describe("columns", () => {
  it("rejects duplicate names ignoring case", () => {
    const columns = base.map((c) => (c.type === "SETS" ? { ...c, name: "reps" } : c));
    expect(check({ columns })).toBe(false);
  });
  it("rejects a second column of one type", () => {
    expect(check({ columns: [...base, { clientId: uid(20), name: "Reps 2", type: "REPS" }] })).toBe(false);
  });
  it("needs exactly one exercise column", () => {
    expect(check({ columns: base.filter((c) => c.type !== "EXERCISE") })).toBe(false);
    expect(check({ columns: [...base, { clientId: uid(21), name: "Other", type: "EXERCISE" }] })).toBe(false);
  });
});

describe("rows", () => {
  it("needs an exercise", () => expect(check({ rows: [row({}, "")] })).toBe(false));
  it("rejects a duplicate exercise in a block", () => {
    expect(check({ rows: [row({}), row({})] })).toBe(false);
  });
  it("allows the same exercise in different blocks", () => {
    const blocks = [block({ rows: [row({})] }), block({ rows: [row({})] })];
    const weeks = [{ days: [{ type: "TRAINING" as const, blocks }] }];
    expect(programContentSchema.safeParse(program({ weeks })).success).toBe(true);
  });

  it.each([
    [COL.sets, 0],
    [COL.sets, 1.5],
    [COL.reps, 0],
    [COL.pct, 0],
    [COL.weight, -1],
    [COL.rpe, 0.5],
    [COL.rpe, 11],
    [COL.rpe, 7.3],
    [COL.rir, -1],
    [COL.rir, 1.5],
  ])("rejects column %s value %s", (column, value) => {
    expect(check({ rows: [row(cell(column, value))] })).toBe(false);
  });

  it("accepts RPE 7.5 and 105 percent", () => {
    const values = { ...cell(COL.rpe, 7.5), ...cell(COL.pct, 105), ...cell(COL.weight, 100) };
    expect(check({ rows: [row(values)] })).toBe(true);
  });

  it("requires a weight with a percentage or RIR", () => {
    expect(check({ rows: [row(cell(COL.pct, 80))] })).toBe(false);
    expect(check({ rows: [row(cell(COL.rir, 2))] })).toBe(false);
    expect(check({ rows: [row({ ...cell(COL.rir, 2), ...cell(COL.weight, 60) })] })).toBe(true);
  });
});
