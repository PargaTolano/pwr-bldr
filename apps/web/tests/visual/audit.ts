// Layout at the widths between and beyond the frames (T063, SC-005) and the keyboard pass (T064,
// FR-011), measured in the browser. run.ts applies both to every screen capture.ts can reach.
import type { Page } from "playwright-core";

export const WIDTHS = [390, 600, 767, 768, 1024, 1440, 1920];

/**
 * Problems with the layout at the current width: a sideways page scroll, a control cut off by the
 * page or by a box that does not scroll, or two controls on top of each other. With a dialog
 * open, only the dialog is checked. Runs in the browser and is self-contained.
 */
function layoutProblems(): string[] {
  const out: string[] = [];
  const root = document.documentElement;
  if (root.scrollWidth > root.clientWidth) out.push(`the page scrolls sideways (${root.scrollWidth} > ${root.clientWidth})`);
  const dialogs = document.querySelectorAll('[data-slot="dialog-content"]');
  const layer: ParentNode = dialogs[dialogs.length - 1] ?? document;
  const name = (el: Element) =>
    `${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") || el.textContent || el.getAttribute("placeholder") || "").trim().slice(0, 40)}"`;

  const controls = Array.from(layer.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea")).filter((el) => {
    const r = el.getBoundingClientRect();
    const cs = getComputedStyle(el);
    // Toasts float over the page by design.
    return r.width > 1 && r.height > 1 && cs.visibility !== "hidden" && !el.closest("[data-sonner-toaster]");
  });

  for (const el of controls) {
    const r = el.getBoundingClientRect();
    let scrolls = false;
    for (let up = el.parentElement; up && up !== document.body; up = up.parentElement) {
      const cs = getComputedStyle(up);
      if (cs.overflowX === "auto" || cs.overflowX === "scroll") {
        scrolls = true;
        break;
      }
      if (cs.overflowX === "hidden" || cs.overflowX === "clip") {
        const box = up.getBoundingClientRect();
        if (r.left < box.left - 1 || r.right > box.right + 1) {
          out.push(`${name(el)} is cut off by its container`);
          break;
        }
      }
    }
    if (!scrolls && (r.left < -1 || r.right > root.clientWidth + 1)) out.push(`${name(el)} is off the page`);
  }

  // The visible part of a control: what its scrolling and clipping ancestors leave of it.
  const visible = controls.map((el) => {
    const r = el.getBoundingClientRect();
    let [left, top, right, bottom] = [r.left, r.top, r.right, r.bottom];
    for (let up = el.parentElement; up && up !== document.body; up = up.parentElement) {
      if (getComputedStyle(up).overflow === "visible") continue;
      const box = up.getBoundingClientRect();
      [left, top, right, bottom] = [Math.max(left, box.left), Math.max(top, box.top), Math.min(right, box.right), Math.min(bottom, box.bottom)];
    }
    return { el, left, top, right, bottom };
  });
  for (let i = 0; i < visible.length; i++) {
    for (let j = i + 1; j < visible.length; j++) {
      const a = visible[i]!;
      const b = visible[j]!;
      if (a.el.contains(b.el) || b.el.contains(a.el)) continue;
      // By design: "Remove 1RM" sits on the button that covers its pill.
      const pill = a.el.closest('[data-slot="one-rep-max-pill"]');
      if (pill && pill.contains(b.el)) continue;
      const w = Math.min(a.right, b.right) - Math.max(a.left, b.left);
      const h = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
      if (w > 1 && h > 1) out.push(`${name(a.el)} overlaps ${name(b.el)}`);
    }
  }
  return out;
}

/** tsx wraps named functions in `__name(...)`; the page has no such helper (see measure.ts). */
const nameHelper = (page: Page) => page.evaluate("window.__name = window.__name || ((f) => f)");

export async function auditWidths(page: Page): Promise<string[]> {
  const out: string[] = [];
  const height = page.viewportSize()!.height;
  await nameHelper(page);
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(300);
    for (const problem of await page.evaluate(layoutProblems)) out.push(`${width} px: ${problem}`);
  }
  return out;
}

/** The focused element: whether it was seen before, its name and whether its focus shows. */
function focused(): { again: boolean; stay: boolean; name: string; named: boolean; shown: boolean } | null {
  const el = document.activeElement as HTMLElement | null;
  if (!el || el === document.body) return null;
  const again = el.hasAttribute("data-audit-seen");
  // A date field keeps focus on one element while Tab steps through its day, month and year.
  const stay = el.hasAttribute("data-audit-last");
  document.querySelectorAll("[data-audit-last]").forEach((n) => n.removeAttribute("data-audit-last"));
  el.setAttribute("data-audit-last", "");
  el.setAttribute("data-audit-seen", "");
  const labels = (el as HTMLInputElement).labels;
  const label =
    el.getAttribute("aria-label") ||
    (el.getAttribute("aria-labelledby") ?? "")
      .split(" ")
      .map((id) => document.getElementById(id)?.textContent ?? "")
      .join(" ")
      .trim() ||
    (labels?.length ? labels[0]!.textContent : "") ||
    el.textContent ||
    el.getAttribute("title") ||
    el.getAttribute("placeholder") ||
    "";
  // A 2 px ring, outline or border (primary, or the field's warning or error colour), on the
  // control or on the box drawn around it. The design draws no other 2 px border. A select is the
  // exception: the design draws its focus as a 1 px primary border ("Select field", Open).
  const rings = (n: Element) => {
    const cs = getComputedStyle(n);
    return (
      cs.boxShadow.includes("0px 0px 0px 2px") ||
      (cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2) ||
      parseFloat(cs.borderTopWidth) >= 2
    );
  };
  const select = el instanceof HTMLSelectElement ? el.closest('[data-slot="native-select"]') : el.closest('[data-slot="select-menu"]');
  const selectShown = !!select && getComputedStyle(select).borderTopColor === "rgb(15, 191, 155)";
  // A Hub card draws the ring of its name's link around the whole card, which the link covers.
  const card = el.closest('[data-slot="program-card"]');
  const near = [el, el.parentElement, el.parentElement?.parentElement, card, ...el.querySelectorAll("*")];
  return {
    again,
    stay,
    name: `${el.tagName.toLowerCase()} "${label.trim().slice(0, 40) || el.outerHTML.slice(0, 80)}"`,
    named: !!label.trim(),
    shown: selectShown || near.some((n) => !!n && rings(n)),
  };
}

/** Controls Tab never reached. Arrow keys move within tabs, menus and lists, so those are left out. */
function unreached(): string[] {
  const dialogs = document.querySelectorAll('[data-slot="dialog-content"]');
  const layer: ParentNode = dialogs[dialogs.length - 1] ?? document;
  return Array.from(layer.querySelectorAll<HTMLElement>("a[href], button, input, select, textarea"))
    .filter((el) => {
      const r = el.getBoundingClientRect();
      return (
        r.width > 1 &&
        r.height > 1 &&
        !(el as HTMLButtonElement).disabled &&
        // Hidden form inputs behind drawn controls (a checkbox's native twin).
        el.getAttribute("aria-hidden") !== "true" &&
        !el.hasAttribute("data-audit-seen") &&
        getComputedStyle(el).visibility !== "hidden" &&
        !el.closest('[role="tablist"], [role="menu"], [role="listbox"], [role="radiogroup"], [data-sonner-toaster]')
      );
    })
    .map((el) => `${el.tagName.toLowerCase()} "${(el.getAttribute("aria-label") || el.textContent || "").trim().slice(0, 40)}"`);
}

/** Tabs through the screen: every control is reachable, named and shows where focus is. */
export async function auditKeyboard(page: Page): Promise<string[]> {
  const out: string[] = [];
  await nameHelper(page);
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  // Tabbing starts where focus last was, so it runs on past the end of the page and round again
  // until it meets a control already seen.
  let outside = 0;
  for (let i = 0; i < 800; i++) {
    await page.keyboard.press("Tab");
    const at = await page.evaluate(focused);
    // Focus left the page: twice in a row means there is nothing to tab to.
    if (!at) {
      if (process.env.AUDIT_TRACE) out.push(`trace ${i}: <outside>`);
      if (++outside > 2) break;
      continue;
    }
    outside = 0;
    if (at.stay && (await page.evaluate(() => document.activeElement instanceof HTMLInputElement && document.activeElement.type === "date"))) continue;
    if (process.env.AUDIT_TRACE) out.push(`trace ${i}: ${at.name}${at.again ? " (again)" : ""}`);
    if (at.again) break;
    if (!at.named) out.push(`${at.name} has no accessible name`);
    if (!at.shown) out.push(`${at.name} shows no focus`);
  }
  for (const name of await page.evaluate(unreached)) out.push(`${name} is not reachable with Tab`);
  return out;
}

/**
 * Controls that are not 44 px high and wide to a finger (008 FR-007): the points 21 px above,
 * below, left and right of the centre must still hit the control or its label. Links inside a
 * sentence are left out. Runs in the browser and is self-contained.
 */
function smallTargets(): string[] {
  const dialogs = document.querySelectorAll('[data-slot="dialog-content"], [role="alertdialog"]');
  const layer: ParentNode = dialogs[dialogs.length - 1] ?? document;
  const out: string[] = [];
  if (!matchMedia("(pointer: coarse)").matches) return ["touch could not be emulated"];
  for (const el of Array.from(layer.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea'))) {
    const cs = getComputedStyle(el);
    const box = el.getBoundingClientRect();
    if (box.width <= 1 || box.height <= 1 || cs.visibility === "hidden" || el.closest("[data-sonner-toaster]")) continue;
    if (el.getAttribute("aria-hidden") === "true" || (el as HTMLInputElement).type === "file") continue;
    // A disabled control takes no tap, and is as large as when it can.
    if ((el as HTMLButtonElement).disabled) continue;
    const sentence = el.tagName === "A" && Array.from(el.parentElement!.childNodes).some((n) => n.nodeType === 3 && n.textContent!.trim());
    if (sentence) continue;
    el.scrollIntoView({ block: "center", inline: "center" });
    const r = el.getBoundingClientRect();
    const [x, y] = [r.left + r.width / 2, r.top + r.height / 2];
    const own = [el, ...Array.from((el as HTMLInputElement).labels ?? [])];
    // A field's wrapper passes a tap on to the field.
    const wrapper = el.matches("input, select, textarea") ? el.parentElement : null;
    const hits = (px: number, py: number) => {
      const at = document.elementFromPoint(px, py);
      return !!at && (own.some((o) => o.contains(at)) || at === wrapper);
    };
    const short = !(hits(x, y - 21) && hits(x, y + 21));
    const narrow = !(hits(x - 21, y) && hits(x + 21, y));
    if (!short && !narrow) continue;
    const name = (el.getAttribute("aria-label") || el.textContent || el.getAttribute("placeholder") || el.getAttribute("name") || "").trim();
    out.push(`${el.tagName.toLowerCase()} "${name.slice(0, 40)}" is ${Math.round(r.width)}×${Math.round(r.height)}, under 44 px ${short ? "high" : "wide"}`);
  }
  return out;
}

export async function auditTouch(page: Page): Promise<string[]> {
  const cdp = await page.context().newCDPSession(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: true, maxTouchPoints: 1 });
  await page.waitForTimeout(300);
  await nameHelper(page);
  const out = await page.evaluate(smallTargets);
  await cdp.send("Emulation.setTouchEmulationEnabled", { enabled: false });
  await cdp.detach();
  return out;
}
