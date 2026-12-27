// Reads boxes and computed styles from the page and compares them with targets.json (T007).
import type { Page } from "playwright-core";
import { normColor, type Spec } from "./design";

export interface Measured {
  x: number;
  y: number;
  w: number;
  h: number;
  pad: [number, number, number, number];
  gap: number;
  radius: [number, number, number, number];
  bg: string;
  border: { color: string; widths: [number, number, number, number] };
  shadow: boolean;
  text: { family: string; size: number; weight: number; lh: number; color: string; letterSpacing: number } | null;
  icon: { size: number; color: string } | null;
  /** Visible elements inside holding their own text: the text runs that set a hug width. */
  textRuns: number;
}

/** How to find one element: a selector (alternatives separated by `||`), searched inside `within`. */
export interface Probe {
  key: string;
  selector: string;
  within?: string;
  /** Measure geometry relative to this element's top-left (document coordinates otherwise). */
  origin?: string;
  /** Take the nth match (from 0) instead of the first: skeleton blocks share one selector. */
  nth?: number;
}

/** Runs in the browser. Kept self-contained: it is serialised by Playwright. */
function readAll(probes: Probe[]): Record<string, Measured | null> {
  const hex = (css: string): string => {
    const m = css.match(/rgba?\(([^)]+)\)/);
    if (!m) return css === "transparent" ? "transparent" : css;
    const parts = m[1]!.split(/[ ,/]+/).filter(Boolean).map(Number);
    const [r, g, b] = parts as [number, number, number];
    const a = parts.length > 3 ? parts[3]! : 1;
    if (a === 0) return "transparent";
    const h2 = (n: number) => Math.round(n).toString(16).padStart(2, "0");
    return `#${h2(r)}${h2(g)}${h2(b)}${a < 1 ? h2(a * 255) : ""}`;
  };
  const px = (v: string) => (v === "normal" ? 0 : parseFloat(v) || 0);
  const family = (f: string) => (f.split(",")[0] ?? "").replace(/["']/g, "").replace(/ Variable$/, "").trim();
  const shown = (el: Element) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== "hidden" && cs.display !== "none";
  };

  const textOf = (el: Element): Measured["text"] => {
    const isField = (e: Element) => e instanceof HTMLInputElement || e instanceof HTMLTextAreaElement || e instanceof HTMLSelectElement;
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_ELEMENT);
    let cur: Element | null = el;
    while (cur) {
      // Text for screen readers only (a 1 px box) is not drawn.
      const box = cur.getBoundingClientRect();
      if (shown(cur) && (box.width > 1 || box.height > 1)) {
        const direct = Array.from(cur.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
        if (direct || isField(cur)) {
          const cs = getComputedStyle(cur);
          let color = cs.color;
          if ((cur instanceof HTMLInputElement || cur instanceof HTMLTextAreaElement) && !cur.value && cur.placeholder) {
            color = getComputedStyle(cur, "::placeholder").color;
          }
          const size = px(cs.fontSize);
          return {
            family: family(cs.fontFamily),
            size,
            weight: Number(cs.fontWeight),
            lh: cs.lineHeight === "normal" ? 0 : px(cs.lineHeight),
            color: hex(color),
            letterSpacing: Math.round(px(cs.letterSpacing) * 100) / 100,
          };
        }
      }
      cur = walker.nextNode() as Element | null;
    }
    return null;
  };

  const iconOf = (el: Element): Measured["icon"] => {
    // A native select cannot hold its chevron: it is a sibling in the same wrapper.
    const host = el instanceof HTMLSelectElement && el.parentElement ? el.parentElement : el;
    const svg = Array.from(host.querySelectorAll("svg")).find(shown);
    if (!svg) return null;
    const cs = getComputedStyle(svg);
    const stroke = cs.stroke && cs.stroke !== "none" ? cs.stroke : cs.fill;
    return { size: Math.round(svg.getBoundingClientRect().width), color: hex(stroke) };
  };

  const out: Record<string, Measured | null> = {};
  for (const p of probes) {
    const scope = p.within ? document.querySelector(p.within) : document;
    // `a || b`: alternatives tried in order.
    let el: Element | null = null;
    for (const sel of p.selector.split("||").map((x) => x.trim())) {
      el = !scope
        ? null
        : p.nth !== undefined
          ? // Only what shows counts: below 768 px the hidden rail holds blocks too.
            (Array.from(scope.querySelectorAll(sel)).filter(shown)[p.nth] ?? null)
          : scope instanceof Element && scope.matches(sel)
            ? scope
            : scope.querySelector(sel);
      if (el) break;
    }
    if (!el || !shown(el)) {
      out[p.key] = null;
      continue;
    }
    const r = el.getBoundingClientRect();
    const o = p.origin ? document.querySelector(p.origin)?.getBoundingClientRect() : null;
    const cs = getComputedStyle(el);
    const widths: [number, number, number, number] = [
      px(cs.borderTopWidth), px(cs.borderRightWidth), px(cs.borderBottomWidth), px(cs.borderLeftWidth),
    ];
    const sideColors = [cs.borderTopColor, cs.borderRightColor, cs.borderBottomColor, cs.borderLeftColor];
    let firstSide = widths.findIndex((w) => w > 0);
    // An inset ring (`inset 0 0 0 Npx`) is an inside stroke, as the design draws it; browsers
    // snap border widths to whole pixels, so fractional strokes such as 1.5 px use a ring.
    const ring = cs.boxShadow.match(/(rgba?\([^)]+\)) 0px 0px 0px ([\d.]+)px inset/);
    if (firstSide < 0 && ring) {
      const w = parseFloat(ring[2]!);
      widths.splice(0, 4, w, w, w, w);
      sideColors.splice(0, 4, ring[1]!, ring[1]!, ring[1]!, ring[1]!);
      firstSide = 0;
    }
    const row = cs.flexDirection.startsWith("row");
    const isFlex = cs.display.includes("flex") || cs.display.includes("grid");
    out[p.key] = {
      x: Math.round((r.left - (o ? o.left : -window.scrollX)) * 100) / 100,
      y: Math.round((r.top - (o ? o.top : -window.scrollY)) * 100) / 100,
      w: Math.round(r.width * 100) / 100,
      h: Math.round(r.height * 100) / 100,
      pad: [px(cs.paddingTop), px(cs.paddingRight), px(cs.paddingBottom), px(cs.paddingLeft)],
      gap: isFlex ? px(row ? cs.columnGap : cs.rowGap) : 0,
      radius: [px(cs.borderTopLeftRadius), px(cs.borderTopRightRadius), px(cs.borderBottomRightRadius), px(cs.borderBottomLeftRadius)],
      bg: hex(cs.backgroundColor),
      border: { color: firstSide >= 0 ? hex(sideColors[firstSide]!) : "transparent", widths },
      // A drop shadow: any outer shadow that is visible (not transparent, not all zero).
      shadow: Array.from(cs.boxShadow.matchAll(/(rgba?\([^)]+\)) (-?[\d.]+)px (-?[\d.]+)px (-?[\d.]+)px (-?[\d.]+)px( inset)?/g)).some(
        (m) => !m[6] && hex(m[1]!) !== "transparent" && [m[2], m[3], m[4], m[5]].some((v) => parseFloat(v!) !== 0),
      ),
      text: textOf(el),
      icon: iconOf(el),
      textRuns: Array.from(el.querySelectorAll("*")).concat(el).filter(
        (e) => shown(e) && Array.from(e.childNodes).some((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim()),
      ).length,
    };
  }
  return out;
}

export async function measure(page: Page, probes: Probe[]): Promise<Record<string, Measured | null>> {
  // tsx (esbuild keepNames) wraps named functions in `__name(...)`; the page has no such helper.
  await page.evaluate("window.__name = window.__name || ((f) => f)");
  return page.evaluate(readAll, probes);
}

export interface Difference {
  slot: string;
  prop: string;
  expected: string;
  actual: string;
  /** For a hug width: how far off (px) and how many text runs set it. */
  textWidth?: { delta: number; runs: number };
}

const near = (a: number, b: number, tol = 1) => Math.abs(a - b) <= tol;
const fmt = (v: unknown) => (typeof v === "string" ? v : JSON.stringify(v));

/** Compares one slot. Geometry within 1 px; colour and type exact. */
export function compare(slot: string, spec: Spec, got: Measured | null, opts: { box?: boolean } = {}): Difference[] {
  if (!got) return [{ slot, prop: "present", expected: "yes", actual: "missing" }];
  const d: Difference[] = [];
  const add = (prop: string, expected: unknown, actual: unknown) => d.push({ slot, prop, expected: fmt(expected), actual: fmt(actual) });

  if (opts.box && spec.box) {
    if (!near(spec.box.x, got.x)) add("x", spec.box.x, got.x);
    if (!near(spec.box.y, got.y)) add("y", spec.box.y, got.y);
  }
  if (spec.w !== undefined && !near(spec.w, got.w)) {
    add("width", spec.w, got.w);
    if (spec.hugW) d[d.length - 1]!.textWidth = { delta: Math.abs(got.w - spec.w), runs: got.textRuns };
  }
  if (spec.h !== undefined && !near(spec.h, got.h)) add("height", spec.h, got.h);
  if (spec.pad && spec.pad.some((v, i) => !near(v, got.pad[i]!, 0.5))) add("padding", spec.pad, got.pad);
  if (spec.gap !== undefined && !near(spec.gap, got.gap, 0.5)) add("gap", spec.gap, got.gap);
  if (spec.radius !== undefined) {
    const want = Array.isArray(spec.radius) ? spec.radius : [spec.radius, spec.radius, spec.radius, spec.radius];
    const ok = want.every((r, i) =>
      r >= 999 ? got.radius[i]! >= Math.min(got.w, got.h) / 2 - 0.5 : near(r, got.radius[i]!, 0.5),
    );
    if (!ok) add("radius", want.map((r) => (r >= 999 ? "full" : r)), got.radius);
  }
  if (spec.bg !== undefined && normColor(spec.bg) !== got.bg) add("background", spec.bg, got.bg);
  if (spec.border !== undefined) {
    const want = spec.border;
    const has = got.border.widths.some((w) => w > 0) && got.border.color !== "transparent";
    if (!want) {
      if (has) add("border", "none", got.border);
    } else if (!has || want.widths.some((w, i) => !near(w, got.border.widths[i]!, 0.25)) || normColor(want.color) !== got.border.color) {
      add("border", want, has ? got.border : "none");
    }
  }
  if (spec.shadow !== undefined && spec.shadow !== got.shadow) add("shadow", spec.shadow, got.shadow);
  if (spec.text) {
    const t = got.text;
    if (!t) add("text", spec.text, "none");
    else {
      if (t.family !== spec.text.family) add("font-family", spec.text.family, t.family);
      if (t.size !== spec.text.size) add("font-size", spec.text.size, t.size);
      if (t.weight !== spec.text.weight) add("font-weight", spec.text.weight, t.weight);
      if (t.lh !== spec.text.lh) add("line-height", spec.text.lh, t.lh);
      if (normColor(spec.text.color) !== t.color) add("text-color", spec.text.color, t.color);
      if (!near(spec.text.letterSpacing, t.letterSpacing, 0.02)) add("letter-spacing", spec.text.letterSpacing, t.letterSpacing);
    }
  }
  if (spec.icon) {
    const i = got.icon;
    if (!i) add("icon", spec.icon, "none");
    else {
      if (i.size !== spec.icon.size) add("icon-size", spec.icon.size, i.size);
      if (normColor(spec.icon.color) !== i.color) add("icon-color", spec.icon.color, i.color);
    }
  }
  return d;
}
