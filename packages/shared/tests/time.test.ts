import { describe, expect, it } from "vitest";
import { formatTime, parseTime } from "../src";

describe("parseTime", () => {
  it("reads minutes and seconds", () => {
    expect(parseTime("7:30")).toBe(450);
    expect(parseTime("999:59.99")).toBe(59_999.99);
    expect(parseTime("0:00")).toBe(0);
  });

  it("reads tenths and hundredths", () => {
    expect(parseTime("0:10.5")).toBe(10.5);
    expect(parseTime("0:10.55")).toBe(10.55);
  });

  it("reads plain seconds", () => {
    expect(parseTime("90")).toBe(90);
    expect(parseTime("10.5")).toBe(10.5);
  });

  it("refuses invalid text", () => {
    for (const text of ["7:75", "0:10.555", "-1", "abc", "1000:00", "", "1:2:3"]) {
      expect(parseTime(text), text).toBeNull();
    }
  });
});

describe("formatTime", () => {
  it("shows minutes and two-digit seconds", () => {
    expect(formatTime(450)).toBe("7:30");
    expect(formatTime(65)).toBe("1:05");
    expect(formatTime(0)).toBe("0:00");
  });

  it("shows hundredths only when the value has a fraction", () => {
    expect(formatTime(10.5)).toBe("0:10.50");
    expect(formatTime(10)).toBe("0:10");
  });
});
