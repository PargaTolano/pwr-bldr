import { describe, expect, it } from "vitest";
import { loginInput, newPassword, passwordRequirements, registerInput } from "../src";

const met = (password: string) => Object.fromEntries(passwordRequirements(password).map((r) => [r.id, r.met]));

describe("new passwords", () => {
  it("need 12 characters and a number or symbol", () => {
    expect(met("abcdefghijk1")).toEqual({ length: true, symbol: true, bytes: true });
    expect(met("abcdefghij1").length).toBe(false);
    expect(met("abcdefghijkl").symbol).toBe(false);
    expect(met("correct horse battery").symbol).toBe(false);
    expect(met("abcdefghijk!").symbol).toBe(true);
  });

  it("count bytes, not characters, for the maximum", () => {
    expect(newPassword.safeParse("a1".repeat(36)).success).toBe(true);
    expect(newPassword.safeParse("a1".repeat(36) + "a").success).toBe(false);
    // 20 characters of 4 bytes each are 80 bytes.
    expect(met("😀".repeat(20))).toEqual({ length: true, symbol: true, bytes: false });
    expect(met("😀".repeat(11)).length).toBe(false);
  });

  it("apply on registration but not on login", () => {
    expect(registerInput.safeParse({ email: "a@example.com", password: "password123" }).success).toBe(false);
    expect(loginInput.safeParse({ email: " A@Example.com ", password: "x".repeat(128) }).data?.email).toBe("a@example.com");
    expect(loginInput.safeParse({ email: "a@example.com", password: "x".repeat(129) }).success).toBe(false);
  });
});
