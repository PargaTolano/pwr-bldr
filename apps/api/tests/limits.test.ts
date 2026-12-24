import { describe, expect, it } from "vitest";
import { Limits } from "../src/lib/security/limits";

function setup() {
  let now = 0;
  const slept: number[] = [];
  const limits = new Limits({
    now: () => now,
    sleep: async (ms) => {
      slept.push(ms / 1000);
      now += ms;
    },
  });
  const attempt = (right: boolean, email = "a@example.com", address = "1.1.1.1") =>
    limits.password(email, address, async () => ({ right, value: null }));
  return { limits, slept, attempt, pass: (seconds: number) => (now += seconds * 1000) };
}

describe("password delay", () => {
  it("starts after the third wrong one, doubles to 30 seconds and never refuses", async () => {
    const { slept, attempt } = setup();
    for (let i = 0; i < 10; i++) await attempt(false);
    expect(slept).toEqual([1, 2, 4, 8, 16, 30, 30]);
  });

  it("is cleared by a right password", async () => {
    const { slept, attempt } = setup();
    for (let i = 0; i < 3; i++) await attempt(false);
    await attempt(true);
    await attempt(false);
    expect(slept).toEqual([1]);
  });

  it("does not delay another address or another email", async () => {
    const { slept, attempt } = setup();
    for (let i = 0; i < 5; i++) await attempt(false);
    slept.length = 0;
    await attempt(false, "a@example.com", "2.2.2.2");
    await attempt(false, "b@example.com");
    expect(slept).toEqual([]);
  });

  it("runs attempts of one pair one at a time", async () => {
    const { slept, attempt } = setup();
    await Promise.all([1, 2, 3, 4, 5].map(() => attempt(false)));
    expect(slept).toEqual([1, 2]);
  });
});

describe("codes and messages", () => {
  it("allows 5 wrong codes in 15 minutes", () => {
    const { limits, pass } = setup();
    for (let i = 0; i < 4; i++) limits.wrongCode("k");
    expect(limits.codeWait("k")).toBe(0);
    limits.wrongCode("k");
    expect(limits.codeWait("k")).toBe(900);
    pass(900);
    expect(limits.codeWait("k")).toBe(0);
  });

  it("allows one message per 60 seconds and 5 per hour", () => {
    const { limits, pass } = setup();
    limits.messageSent("k");
    expect(limits.messageWait("k")).toBe(60);
    for (let i = 0; i < 4; i++) {
      pass(60);
      expect(limits.messageWait("k")).toBe(0);
      limits.messageSent("k");
    }
    pass(60);
    expect(limits.messageWait("k")).toBe(3600 - 300);
    expect(limits.messageWait("other")).toBe(0);
  });
});
