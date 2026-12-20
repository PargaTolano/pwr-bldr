import { describe, expect, it } from "vitest";
import { cn } from "../src/lib/cn";

describe("cn", () => {
  it("keeps a type style next to a text color", () => {
    expect(cn("text-h3 text-text")).toBe("text-h3 text-text");
    expect(cn("text-label", "bg-primary text-on-primary")).toBe("text-label bg-primary text-on-primary");
  });

  it("lets a later type style replace an earlier one", () => {
    expect(cn("text-label", "text-body-sm")).toBe("text-body-sm");
  });
});
