import { describe, expect, it } from "vitest";
import { toPlan } from "../src/lib/access/planView";
import { firstBlock, firstSets, HIDDEN_NUMBERS, SECRET_NOTE, SECRET_REASON, SQUAT_ID, storedContent } from "./plan.fixtures";

/** Every primitive anywhere in a value. */
function leaves(value: unknown): unknown[] {
  if (value === null || typeof value !== "object") return [value];
  return Object.values(value).flatMap(leaves);
}

describe("toPlan (research R2)", () => {
  const content = storedContent();
  const plan = toPlan(content);
  const [first, second] = firstSets(plan);
  const [repsCol, weightCol, pctCol, rpeCol] = firstBlock(plan).columns.map((c) => c.clientId) as [string, string, string, string];

  it("sends every set as pending and empty", () => {
    for (const set of firstSets(plan)) {
      expect(set).toMatchObject({ status: "PENDING", notes: "", failureReason: "", performed: {} });
    }
  });

  it("empties computed cells and keeps typed ones", () => {
    expect(first!.values[weightCol]!.value).toBeNull();
    expect(first!.values[rpeCol]!.value).toBeNull();
    expect(first!.values[pctCol]!.value).toBe(75);
    expect(first!.values[repsCol]!.value).toBe(5);
    expect(second!.values[pctCol]!.value).toBeNull();
    expect(second!.values[weightCol]!.value).toBe(120);
    expect(second!.values[rpeCol]!.value).toBe(9);
    expect(firstBlock(plan).notes).toBe("Brace hard");
  });

  it("lists the lifts without their 1RMs", () => {
    expect(plan.oneRepMaxes).toEqual([
      { exerciseId: SQUAT_ID, exerciseName: "Barbell Squat", value: null, sourceWeight: null, sourceReps: null },
    ]);
  });

  it("does not reveal when the owner trains", () => {
    expect(plan.updatedAt).toBe(content.createdAt);
    expect(plan.version).toBe(content.editVersion);
  });

  it("holds no hidden value anywhere", () => {
    const all = leaves(plan);
    for (const hidden of [...HIDDEN_NUMBERS, SECRET_NOTE, SECRET_REASON, content.updatedAt]) {
      expect(all).not.toContain(hidden);
    }
  });

  it("leaves the source untouched", () => {
    expect(content.oneRepMaxes[0]!.value).toBe(191.25);
    expect(firstSets(content)[0]!.status).toBe("COMPLETED");
  });
});
