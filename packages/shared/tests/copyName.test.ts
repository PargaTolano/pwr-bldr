import { describe, expect, it } from "vitest";
import { copyName, programName } from "../src/schemas/program";

describe("copyName (FR-015b)", () => {
  it("appends (copy) to a name", () => {
    expect(copyName("UL UFB")).toBe("UL UFB (copy)");
  });

  it("appends (copy) again to a copy", () => {
    expect(copyName("UL UFB (copy)")).toBe("UL UFB (copy) (copy)");
  });

  it("keeps a 100-character name within the limit and ends with (copy)", () => {
    const result = copyName("a".repeat(100));
    expect(result.length).toBeLessThanOrEqual(100);
    expect(result.endsWith(" (copy)")).toBe(true);
    expect(result).toBe(`${"a".repeat(93)} (copy)`);
  });

  it("drops a space left before the suffix when it cuts a name", () => {
    const result = copyName(`${"a".repeat(92)} bbbbbbbb`);
    expect(result.length).toBeLessThanOrEqual(100);
    expect(result).toBe(`${"a".repeat(92)} (copy)`);
  });

  it("always passes the programName rule", () => {
    for (const name of ["x", "a".repeat(100), `${"b".repeat(50)} ${"c".repeat(49)}`]) {
      expect(programName.safeParse(copyName(name)).success).toBe(true);
    }
  });
});
