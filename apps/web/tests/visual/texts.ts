// Compares what a slot says and draws, not only its box (feature 007, T091): every text with its
// wording, type style, colour and alignment, and every chart mark with its place and colour.
import type { Page } from "playwright-core";
import { normColor, type Box, type Mark, type TextTarget } from "./design";
import type { Difference } from "./measure";

type Found = Required<TextTarget>;

/** Runs in the browser and is self-contained. Boxes are relative to the slot. */
function read(selector: string): { height: number; texts: Found[]; marks: Mark[] } | null {
  const root = document.querySelector(selector);
  if (!root) return null;
  const at = root.getBoundingClientRect();
  const hex = (css: string) => {
    const parts = (css.match(/rgba?\(([^)]+)\)/)?.[1] ?? "").split(/[ ,/]+/).filter(Boolean).map(Number);
    if (parts.length < 3) return css;
    const h2 = (n: number) => Math.round(n).toString(16).padStart(2, "0");
    return `#${parts.slice(0, 3).map(h2).join("")}${parts.length > 3 && parts[3]! < 1 ? h2(parts[3]! * 255) : ""}`;
  };
  const round = (v: number) => Math.round(v * 100) / 100;
  const box = (l: number, t: number, w: number, h: number) => ({ x: round(l - at.left), y: round(t - at.top), w: round(w), h: round(h) });

  const texts: Found[] = [];
  for (const el of [root, ...root.querySelectorAll("*")]) {
    const cs = getComputedStyle(el);
    const r = el.getBoundingClientRect();
    if (r.width <= 1 || r.height <= 1 || cs.visibility === "hidden" || cs.opacity === "0" || el.closest("option, style")) continue;
    // The tooltip is a slot of its own, over its chart.
    if (el.closest('[data-slot="chart-tooltip"]')?.parentElement?.closest(selector)) continue;
    let text = "";
    let color = cs.color;
    let place = box(0, 0, 0, 0);
    if (el instanceof HTMLSelectElement || (el instanceof HTMLInputElement && el.type !== "date")) {
      text = el instanceof HTMLSelectElement ? (el.selectedOptions[0]?.text ?? "") : el.value || el.placeholder;
      // A typed password is drawn as bullets.
      if (el instanceof HTMLInputElement && el.type === "password") text = "•".repeat(el.value.length) || el.placeholder;
      if (el instanceof HTMLInputElement && !el.value) color = getComputedStyle(el, "::placeholder").color;
      // The browser gives no box for a field's text: its left edge is what is compared.
      place = box(r.left + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth), r.top, 0, r.height);
    } else if (el instanceof HTMLTextAreaElement) {
      text = el.value || el.placeholder;
      // Collapsed for a moment, its scroll height is the text's own height plus the padding.
      const height = el.style.height;
      el.style.height = "0";
      const lines = el.scrollHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
      el.style.height = height;
      place = box(
        r.left + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth),
        r.top + parseFloat(cs.paddingTop) + parseFloat(cs.borderTopWidth),
        0,
        lines,
      );
    } else {
      const nodes = Array.from(el.childNodes).filter((n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim());
      if (!nodes.length) continue;
      text = nodes.map((n) => n.textContent).join("");
      const range = document.createRange();
      range.setStartBefore(nodes[0]!);
      range.setEndAfter(nodes[nodes.length - 1]!);
      const t = el instanceof SVGElement ? r : range.getBoundingClientRect();
      place = box(t.left, t.top, t.width, t.height);
    }
    text = text.replace(/\s+/g, " ").trim();
    if (!text) continue;
    // The design types capitals; the app may set them in CSS.
    if (cs.textTransform === "uppercase") text = text.toUpperCase();
    texts.push({
      text,
      family: (cs.fontFamily.split(",")[0] ?? "").replace(/["']/g, "").replace(/ Variable$/, "").trim(),
      size: parseFloat(cs.fontSize),
      weight: Number(cs.fontWeight),
      // SVG text has no line height.
      lh: el instanceof SVGElement ? 0 : parseFloat(cs.lineHeight) || 0,
      color: hex(el instanceof SVGElement ? cs.fill : color),
      letterSpacing: round(parseFloat(cs.letterSpacing) || 0),
      box: place,
    });
  }

  const marks: Mark[] = [];
  const add = (kind: Mark["kind"], query: string, paint: "fill" | "stroke") => {
    for (const el of root.querySelectorAll<SVGGraphicsElement>(query)) {
      const b = el.getBBox();
      const m = el.getScreenCTM();
      if (!m) continue;
      const cs = getComputedStyle(el);
      marks.push({
        kind,
        box: box(b.x * m.a + m.e, b.y * m.d + m.f, b.width * m.a, b.height * m.d),
        color: hex(cs[paint]),
        ...(kind === "line" ? { dash: cs.strokeDasharray === "none" ? "" : cs.strokeDasharray.replace(/px|,/g, "") } : {}),
      });
    }
  };
  add("grid", ".recharts-cartesian-grid-horizontal line", "stroke");
  add("line", ".recharts-line-curve", "stroke");
  add("bar", ".recharts-bar-rectangle path", "fill");
  add("dot", ".recharts-line-dots circle", "fill");
  return { height: at.height, texts, marks };
}

const near = (a: number, b: number, tol: number) => Math.abs(a - b) <= tol;
/** A text sits where it is drawn when one edge, or its centre, does: the browser sets text a little wider or narrower. */
const aligned = (a: Box, b: Box) =>
  near(a.x, b.x, 1) || (b.w > 0 && (near(a.x + a.w, b.x + b.w, 1) || near(a.x + a.w / 2, b.x + b.w / 2, 1)));
const middle = (b: Box) => b.y + b.h / 2;
const distance = (a: Box | undefined, b: Box) =>
  a ? Math.min(Math.abs(a.x - b.x), Math.abs(a.x + a.w - b.x - b.w)) + Math.abs(middle(a) - middle(b)) : 0;

/** Pairs each drawn text with one of the app's: the same wording first, then whatever stands nearest. */
function pair(want: TextTarget[], got: Found[]): [TextTarget, Found | null][] {
  const left = new Set(got);
  const out = new Map<TextTarget, Found | null>();
  for (const same of [true, false]) {
    for (const w of want) {
      if (out.get(w)) continue;
      let best: Found | null = null;
      for (const g of left) {
        if (same ? g.text !== w.text : distance(w.box, g.box) > 60) continue;
        if (!best || distance(w.box, g.box) < distance(w.box, best.box)) best = g;
      }
      if (best) left.delete(best);
      out.set(w, best);
    }
  }
  got.splice(0, got.length, ...left);
  return want.map((w) => [w, out.get(w) ?? null]);
}

export async function compareContent(
  page: Page,
  slot: string,
  selector: string,
  want: { texts?: TextTarget[]; marks?: Mark[]; height?: number },
): Promise<Difference[]> {
  await page.evaluate("window.__name = window.__name || ((f) => f)");
  const got = await page.evaluate(read, selector);
  const d: Difference[] = [];
  // A missing slot is already reported by measure.ts.
  if (!got) return d;
  const add = (name: string, prop: string, expected: unknown, actual: unknown) =>
    d.push({ slot: `${slot} › ${name}`, prop, expected: String(expected), actual: String(actual) });

  const rest = [...got.texts];
  for (const [w, g] of pair(want.texts ?? [], rest)) {
    const name = `"${w.text}"`;
    if (!g) {
      add(name, "wording", w.text, "missing");
      continue;
    }
    if (g.text !== w.text) add(name, "wording", w.text, g.text);
    const style = (t: TextTarget) => `${t.family} ${t.size}/${g.lh === 0 ? "-" : t.lh} ${t.weight} ${t.letterSpacing}`;
    if (style(g) !== style(w)) add(name, "type", style(w), style(g));
    if (normColor(w.color) !== g.color) add(name, "color", w.color, g.color);
    if (w.box) {
      if (!aligned(w.box, g.box)) add(name, "x", `${w.box.x}–${w.box.x + w.box.w}`, `${g.box.x}–${g.box.x + g.box.w}`);
      if (!near(middle(w.box), middle(g.box), 1.5)) add(name, "y", middle(w.box), middle(g.box));
    }
  }
  // Text below the drawn end of the slot belongs to the table rows the design does not draw (FR-029).
  for (const g of rest) {
    if (want.texts && (want.height === undefined || g.box.y < want.height)) add(`"${g.text}"`, "wording", "not drawn", g.text);
  }

  for (const kind of ["grid", "line", "bar", "dot"] as const) {
    const order = (a: Mark, b: Mark) => a.box.x - b.box.x || a.box.y - b.box.y;
    const w = (want.marks ?? []).filter((m) => m.kind === kind);
    const g = got.marks.filter((m) => m.kind === kind);
    // Two lines share an x: match them by colour instead.
    if (kind === "line") [w, g].forEach((l) => l.sort((a, b) => a.color.localeCompare(b.color)));
    else [w, g].forEach((l) => l.sort(order));
    if (!want.marks) continue;
    if (w.length !== g.length) {
      add(kind, "count", w.length, g.length);
      continue;
    }
    w.forEach((m, i) => {
      const a = g[i]!;
      const name = `${kind} ${i + 1}`;
      for (const p of ["x", "y", "w", "h"] as const) if (!near(m.box[p], a.box[p], 1)) add(name, p, m.box[p], a.box[p]);
      if (normColor(m.color) !== a.color) add(name, "color", m.color, a.color);
      if (kind === "line" && m.dash !== a.dash) add(name, "dash", m.dash || "solid", a.dash || "solid");
    });
  }
  return d;
}
