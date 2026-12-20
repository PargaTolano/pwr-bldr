// SC-003: colours and type styles come only from the Design System's tokens (index.css).
import { describe, expect, it } from "vitest";

const sources = import.meta.glob<string>("../src/**/*.tsx", { query: "?raw", import: "default", eager: true });

const PALETTE =
  "white|black|slate|gray|zinc|neutral|stone|red|orange|amber|yellow|lime|green|emerald|teal|cyan|sky|blue|indigo|violet|purple|fuchsia|pink|rose";

const RULES: [string, RegExp][] = [
  ["hex colour literal", /#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/i],
  ["rgb or hsl colour literal", /\b(?:rgba?|hsla?|oklch)\(/i],
  [
    "colour outside the tokens",
    new RegExp(`\\b(?:bg|text|border|ring|outline|fill|stroke|from|via|to|decoration|caret|shadow)-(?:${PALETTE})\\b`),
  ],
  ["arbitrary colour class", /\b(?:bg|text|border|ring|fill|stroke)-\[(?:#|rgb|hsl|oklch|color:)/],
  ["font size outside the text styles", /\btext-(?:xs|sm|base|lg|xl|\dxl)\b|\btext-\[[\d.]|\bfontSize\b/],
];

describe("design tokens (SC-003)", () => {
  it("scans the components and routes", () => {
    expect(Object.keys(sources).length).toBeGreaterThan(30);
  });

  it.each(RULES)("has no %s", (_, pattern) => {
    const found = Object.entries(sources).flatMap(([file, text]) =>
      text.split("\n").flatMap((line, i) => (pattern.test(line) ? [`${file}:${i + 1}: ${line.trim()}`] : [])),
    );
    expect(found).toEqual([]);
  });
});
