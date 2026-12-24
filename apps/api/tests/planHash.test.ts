import { randomUUID } from "node:crypto";
import { describe, expect, it } from "vitest";
import { planHash } from "../src/lib/hash/planHash";
import { firstBlock, firstSets, storedContent } from "./plan.fixtures";

const OWNER = randomUUID();
type Content = ReturnType<typeof storedContent>;
const hash = (change: (content: Content) => void = () => {}, owner = OWNER) => {
  const content = storedContent();
  change(content);
  return planHash(content, owner);
};

describe("planHash (research R5)", () => {
  const base = hash();

  it("is a SHA-256 that ignores ids", () => {
    expect(base).toMatch(/^[0-9a-f]{64}$/);
    // Every call of storedContent has new ids for weeks, days, blocks, columns, exercises and sets.
    expect(hash()).toBe(base);
  });

  it.each<[string, (c: Content) => void]>([
    ["results", (c) => Object.assign(firstSets(c)[0]!, { status: "PENDING", notes: "other", performed: {} })],
    ["1RMs", (c) => (c.oneRepMaxes = [])],
    ["tags, description and visibility", (c) => Object.assign(c, { tags: ["Strength"], description: "Hi", visibility: "PUBLIC" })],
    ["dates and versions", (c) => Object.assign(c, { updatedAt: "2027-01-01T00:00:00.000Z", version: 100, createdAt: "2027-01-01T00:00:00.000Z" })],
  ])("is the same for programs that differ only in %s", (_, change) => {
    expect(hash(change)).toBe(base);
  });

  it.each<[string, (c: Content) => void]>([
    ["name", (c) => (c.name = "Block B")],
    ["unit system", (c) => (c.unitSystem = "IMPERIAL")],
    ["day labels", (c) => (c.dayLabeling = "WEEKDAYS")],
    ["structure", (c) => c.weeks.push({ days: [] })],
    ["typed value", (c) => (firstSets(c)[1]!.values[firstBlock(c).columns[1]!.clientId] = { value: 125, source: "manual" })],
    ["block note", (c) => (firstBlock(c).notes = "Other")],
  ])("differs for another %s", (_, change) => {
    expect(hash(change)).not.toBe(base);
  });

  it("differs for another owner", () => {
    expect(hash(undefined, randomUUID())).not.toBe(base);
  });
});
