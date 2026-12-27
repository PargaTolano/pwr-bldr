import { describe, expect, it } from "vitest";
import { historyHash } from "../src/lib/hash/historyHash";

const entry = { programId: "program", content: { a: 1, b: [{ c: 2 }] }, ownerId: "owner", prevHash: null };

describe("history hash", () => {
  it("hashes a first entry with no previous hash", () => {
    expect(historyHash(entry)).toMatch(/^[0-9a-f]{64}$/);
  });
  it("ignores key order", () => {
    expect(historyHash({ ...entry, content: { b: [{ c: 2 }], a: 1 } })).toBe(historyHash(entry));
  });
  it("changes with the program, content, owner or previous hash (R-08)", () => {
    const hashes = [
      entry,
      { ...entry, programId: "another" },
      { ...entry, content: { a: 2, b: [{ c: 2 }] } },
      { ...entry, ownerId: "other" },
      { ...entry, prevHash: "x" },
    ].map(historyHash);
    expect(new Set(hashes).size).toBe(5);
  });
});
