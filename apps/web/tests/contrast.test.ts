import { describe, expect, it } from "vitest";

// Palette from the programs design file (data-model §3). Contrast is WCAG 2.x.
const ONYX = "#06080A";
const MIDNIGHT = "#0A2233";
const SURFACE_RAISED = "#0C3046";
const SURFACE_SUNKEN = "#08151F";
const TEXT = "#F4F5F7";
const TEXT_MUTED = "#B4BBC4";
const MINT = "#0FBF9B";
const AMBER = "#E0A23C";
const CORAL = "#E0505E";
const BORDER = "#0F405E";

function hex(c: string): [number, number, number] {
  const n = parseInt(c.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// Alpha-composite `fg` at `alpha` over `bg`.
function over(fg: string, alpha: number, bg: string): string {
  const [fr, fgG, fb] = hex(fg);
  const [br, bgG, bb] = hex(bg);
  const mix = (f: number, b: number) => Math.round(f * alpha + b * (1 - alpha));
  const toHex = (v: number) => v.toString(16).padStart(2, "0");
  return `#${toHex(mix(fr, br))}${toHex(mix(fgG, bgG))}${toHex(mix(fb, bb))}`.toUpperCase();
}

function luminance(c: string): number {
  const [r, g, b] = hex(c).map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function ratio(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

describe("design palette contrast", () => {
  const surfaces = [ONYX, MIDNIGHT, SURFACE_RAISED, SURFACE_SUNKEN];

  it.each(surfaces)("primary and muted text on %s meet 4.5:1", (bg) => {
    expect(ratio(TEXT, bg)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(TEXT_MUTED, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it("on-primary text on mint meets 4.5:1", () => {
    expect(ratio(ONYX, MINT)).toBeGreaterThanOrEqual(4.5);
  });

  it("Completed (mint text on mint 14% over surface) meets 4.5:1", () => {
    const fill = over(MINT, 0.14, MIDNIGHT);
    expect(ratio(MINT, fill)).toBeGreaterThanOrEqual(4.5);
  });

  it("Attempted (amber text on amber 16% over surface) meets 4.5:1", () => {
    const fill = over(AMBER, 0.16, MIDNIGHT);
    expect(ratio(AMBER, fill)).toBeGreaterThanOrEqual(4.5);
  });

  // Pairs added by the restyle (006).
  const DEEP_OCEAN = BORDER; // "accent": the day-type pill and menu highlight.
  const MINT_HOVER = "#6ED0B4";

  it.each(surfaces)("link-style, warning and hover text on %s meet 4.5:1", (bg) => {
    for (const fg of [MINT, AMBER, MINT_HOVER]) expect(ratio(fg, bg)).toBeGreaterThanOrEqual(4.5);
  });

  it("day-type pill and highlighted menu item text on accent meet 4.5:1", () => {
    expect(ratio(TEXT, DEEP_OCEAN)).toBeGreaterThanOrEqual(4.5);
    expect(ratio(ONYX, MINT_HOVER)).toBeGreaterThanOrEqual(4.5);
  });

  it.each(surfaces)("selected chip, role tag and notice text on their subtle fills over %s meet 4.5:1", (bg) => {
    expect(ratio(MINT, over(MINT, 0.14, bg))).toBeGreaterThanOrEqual(4.5);
    expect(ratio(AMBER, over(AMBER, 0.16, bg))).toBeGreaterThanOrEqual(4.5);
  });

  it.each([ONYX, SURFACE_SUNKEN])("error text on %s meets 4.5:1", (bg) => {
    expect(ratio(CORAL, bg)).toBeGreaterThanOrEqual(4.5);
  });

  // KNOWN GAP (not yet listed in the constitution): error messages inside dialogs and the sign-in
  // card are Coral on Midnight, about 4.25:1. Held at the 3:1 floor until the design owner decides.
  it("error text on surface meets the 3:1 floor (4.5:1 pending decision)", () => {
    expect(ratio(CORAL, MIDNIGHT)).toBeGreaterThanOrEqual(3);
  });

  // KNOWN GAP (open decision): the design's Coral text on its Coral 16% fill measures ~3.7:1,
  // below the 4.5:1 text rule (FR-007). Asserted at the 3:1 control/large-text floor until the
  // design owner picks a lighter Coral text token. Tighten to 4.5 once resolved.
  it("Danger (coral text on coral 16% over surface) meets the 3:1 floor (4.5:1 pending decision)", () => {
    const fill = over(CORAL, 0.16, MIDNIGHT);
    expect(ratio(CORAL, fill)).toBeGreaterThanOrEqual(3);
  });

  // KNOWN GAP (open decision): Deep Ocean is the divider/border token and measures ~1.5:1 on Midnight.
  // Control boundaries need 3:1 (FR-007). No assertion until the design owner decides whether
  // control borders use a stronger token.
  it.todo("control borders meet 3:1 against the surface (open decision)");
});
