// Visual check (feature 006, T008): seeds the frame data, opens each drawn screen and state,
// screenshots it, measures every slot and every gallery component against targets.json, and
// writes frames/report.md. Exits non-zero on any difference that accepted.json does not list.
//
//   BASE_URL=http://web:5173 FRAMES_DIR=/out tsx tests/visual/run.ts [--only components|frames]
//
// In Compose this runs in the `visual` service (docker/docker-compose.visual.yml).
import { existsSync, readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { chromium, type Browser, type Page } from "playwright-core";
import { auditKeyboard, auditTouch, auditWidths } from "./audit";
import { scenes, surfaces, type Ctx } from "./capture";
import type { Spec, Targets } from "./design";
import { compare, measure, type Difference, type Probe } from "./measure";
import { compareContent } from "./texts";
import { COACH, TRAINEE, seed, session, shareUlUfb } from "./seed";
import { seed007 } from "./seed007";
import { scenes007, undrawn007 } from "./scenes007";
import { seed008, passSecondStep, COACH008, PASSWORD008 } from "./seed008";
import { passkeyCheck, scenes008, undrawn008 } from "./scenes008";
import { CLOCK, PEOPLE, seedHub, seedPrograms, seedProfile, type Seeded009, type Who } from "./seed009";
import { type Scene009, scenes009, undrawn009 } from "./scenes009";

const here = dirname(fileURLToPath(import.meta.url));
const BASE = process.env.BASE_URL ?? "http://localhost:5173";
// Features 007 and 009 (`--feature 00N` or FEATURE=00N) use their own targets, accepted list, seed and scenes.
const argFeature = process.argv.includes("--feature") ? process.argv[process.argv.indexOf("--feature") + 1] : undefined;
const feature = argFeature ?? process.env.FEATURE ?? "006";
const f007 = feature === "007";
const f008 = feature === "008";
const f009 = feature === "009";
const SPECS: Record<string, string> = {
  "006": "006-restyle-design-system",
  "007": "007-trainee-progress-dashboard",
  "008": "008-supabase-auth-account-settings",
  "009": "009-hub-public-profiles",
};
const SPEC = SPECS[feature]!;
/** `targets.json` for 006, `targets.00N.json` for a later feature; `accepted` alike. */
const fileOf = (name: string) => (f007 || f008 || f009 ? `${name}.${feature}.json` : `${name}.json`);
const OUT = process.env.FRAMES_DIR ?? join(here, "../../../../specs", SPEC, "frames");
const only = process.argv.includes("--only") ? process.argv[process.argv.indexOf("--only") + 1] : undefined;
/** The fixed clock of every 007 browser context (research R5, R12). */
const FIXED_CLOCK = "2026-12-20T12:00:00";

const targets = JSON.parse(readFileSync(join(here, fileOf("targets")), "utf8")) as Targets;

interface Accepted {
  id: number;
  reason: string;
  /** Glob patterns (`*` and `{a,b}`). A difference is accepted when every given pattern matches. */
  section?: string;
  slot?: string;
  prop?: string;
  /** "accepted", or "proposed…" until the design owner approves it (FR-053). */
  status?: string;
  /** Exact drawn and shown values, so that an entry for one number covers nothing else. */
  expected?: string;
  actual?: string;
  /** The app is taller (or lower) than drawn by exactly this many px, within 1. */
  delta?: number;
  /** Texts only: accepted when shifted sideways by at most this many px. */
  maxShift?: number;
  /** Hug widths only: accepted when off by at most this many px per text run inside. */
  maxPerTextRun?: number;
}
const accepted = JSON.parse(readFileSync(join(here, fileOf("accepted")), "utf8")) as Accepted[];
const escape = (s: string) => s.replace(/[.+?^${}()|[\]\\]/g, "\\$&");
/** `*` matches any text and `{a,b}` either word. */
const glob = (pattern: string | undefined, value: string) =>
  pattern === undefined ||
  new RegExp(
    `^${pattern
      .split(/(\{[^}]*\}|\*)/)
      .map((t) => (t === "*" ? ".*" : t.startsWith("{") ? `(${t.slice(1, -1).split(",").map(escape).join("|")})` : escape(t)))
      .join("")}$`,
  ).test(value);
const acceptedBy = (section: string, d: Difference) =>
  accepted.find((a) => {
    if (a.maxPerTextRun !== undefined) {
      return !!d.textWidth && d.textWidth.runs > 0 && d.textWidth.delta <= a.maxPerTextRun * d.textWidth.runs;
    }
    if (a.expected !== undefined && a.expected !== d.expected) return false;
    if (a.actual !== undefined && a.actual !== d.actual) return false;
    if (a.delta !== undefined && !(Math.abs(Number(d.actual) - Number(d.expected) - a.delta) <= 1)) return false;
    if (a.maxShift !== undefined && !(Math.abs(parseFloat(d.actual) - parseFloat(d.expected)) <= a.maxShift)) return false;
    return (a.section || a.slot || a.prop) && glob(a.section, section) && glob(a.slot, d.slot) && glob(a.prop, d.prop);
  });

interface Section {
  name: string;
  error?: string;
  diffs: Difference[];
  shot?: string;
}
const sections: Section[] = [];

async function waitForApp() {
  const until = Date.now() + 300_000;
  for (;;) {
    try {
      // The gallery needs only the web server; frames need the API too (401 = it answers).
      const r = await fetch(only === "components" && !f007 && !f008 && !f009 ? `${BASE}/tests/visual/gallery.html` : `${BASE}/api/exercises?query=bench`);
      if (r.status === 200 || r.status === 401) return;
    } catch {
      // not up yet
    }
    if (Date.now() > until) throw new Error(`${BASE} did not answer within 5 minutes`);
    await new Promise((r) => setTimeout(r, 2000));
  }
}

// ---- Components (Design System) ----

/** Element of a component part, inside the component's element. */
const PART_SELECTORS: Record<string, string> = {
  label: '[data-slot="label"]',
  control: '[data-slot="input"], [data-slot="native-select"]',
  heading: '[data-slot="dropdown-menu-label"]',
  item: '[data-slot="dropdown-menu-radio-item"], [data-slot="dropdown-menu-item"]',
};

/** Components measured inside another gallery component. */
const NESTED: Record<string, string> = {
  "filter.segment-selected": '[data-target="filter"] [role="tab"][data-state="active"]',
  "filter.segment": '[data-target="filter"] [role="tab"][data-state="inactive"]',
  "data-table.header": '[data-gallery="data-table.header"]',
  "data-table.row": '[data-gallery="data-table.row"]',
};

const DIALOG_PARTS: Record<string, string> = {
  "dialog.new-program": '[data-slot="dialog-content"]',
  "dialog.new-program.header": '[data-slot="dialog-header"]',
  "dialog.new-program.body": '[data-slot="dialog-body"]',
  "dialog.new-program.footer": '[data-slot="dialog-footer"]',
};

/** Parts are looked up inside the component: a gallery-marked element or the wrapper's child. */
const PART_PARENTS: Record<string, string> = { "status-menu": '[data-gallery="status-menu"]' };
const partParent = (base: string) => PART_PARENTS[base] ?? `[data-target="${base}"] > *`;

function componentProbe(key: string): Probe {
  if (DIALOG_PARTS[key]) return { key, selector: DIALOG_PARTS[key]! };
  if (NESTED[key]) return { key, selector: NESTED[key]! };
  const [base, part] = key.split("/") as [string, string | undefined];
  const self = `[data-gallery="${base}"] || [data-target="${base}"] [data-slot="${base}"] || [data-target="${base}"] > *`;
  if (!part) return { key, selector: self };
  // `within` takes one selector: parts live in gallery-marked elements or the wrapper's child.
  const parent = partParent(base);
  return { key, within: parent, selector: PART_SELECTORS[part] ?? `[data-slot="${part}"]` };
}

async function applyState(page: Page, probe: Probe, key: string) {
  const base = key.split("/")[0]!;
  const state = base.split(".").at(-1);
  let el = page.locator(probe.within ?? "nothing").first();
  if (!probe.within) {
    for (const sel of probe.selector.split("||").map((x) => x.trim())) {
      el = page.locator(sel).first();
      if (await el.count()) break;
    }
  }
  if (state === "hover") {
    await el.scrollIntoViewIfNeeded();
    await el.hover({ force: true, timeout: 5000 });
  }
  if (state === "focus" || state === "open") {
    const field = el.locator("input, select, textarea");
    if (await field.count()) await field.first().focus();
    else await el.focus();
  }
  await page.waitForTimeout(150);
}

async function components(browser: Browser) {
  // Device scale 2 so 1.5 px borders are not rounded to whole pixels; CSS geometry is unchanged.
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 2 });
  const section: Section = { name: "Design System", diffs: [] };
  sections.push(section);
  try {
    const keys = Object.keys(targets.components);
    const isDialog = (k: string) => k in DIALOG_PARTS;
    const stateful = (k: string) => /\.(hover|focus|open)$/.test(k.split("/")[0]!);

    await page.goto(`${BASE}/tests/visual/gallery.html`);
    await page.locator("[data-target]").first().waitFor({ timeout: 60_000 });
    await page.evaluate("document.fonts.ready");
    // Menus are fixed-position: make the viewport as tall as the gallery so all are on screen.
    const height = (await page.evaluate("document.documentElement.scrollHeight")) as number;
    await page.setViewportSize({ width: 1440, height: Math.max(900, Math.ceil(height)) });
    await page.waitForTimeout(300);
    section.shot = "components.app.png";
    await page.screenshot({ path: join(OUT, section.shot), fullPage: true });

    const plain = keys.filter((k) => !isDialog(k) && !stateful(k));
    const got = await measure(page, plain.map(componentProbe));
    for (const k of plain) section.diffs.push(...compare(k, targets.components[k] as Spec, got[k] ?? null));

    for (const k of keys.filter((k) => !isDialog(k) && stateful(k))) {
      const probe = componentProbe(k);
      await page.mouse.move(1430, 890);
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      try {
        await applyState(page, probe, k);
      } catch (e) {
        section.diffs.push({ slot: k, prop: "state", expected: "applied", actual: (e as Error).message.split("\n")[0]! });
        continue;
      }
      const one = await measure(page, [probe]);
      section.diffs.push(...compare(k, targets.components[k] as Spec, one[k] ?? null));
    }

    await page.goto(`${BASE}/tests/visual/gallery.html?view=dialog`);
    await page.locator('[data-slot="dialog-content"]').waitFor({ timeout: 30_000 });
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.waitForTimeout(400);
    await page.screenshot({ path: join(OUT, "dialog-shell.app.png") });
    const dk = keys.filter(isDialog);
    const dg = await measure(page, dk.map(componentProbe));
    for (const k of dk) section.diffs.push(...compare(k, targets.components[k] as Spec, dg[k] ?? null));
  } catch (e) {
    section.error = (e as Error).message.split("\n")[0];
  }
  await page.close();
}

// ---- Frames ----

const SLOT_SELECTORS: Record<string, string> = {
  dialog: '[data-slot="dialog-content"]',
  // The picker's scrolling body (008 "List").
  "dialog-list": '[data-slot="dialog-body"]',
  // The public profile (009): one selector for each section header and each review card.
  "featured-header": '[data-slot="featured-programs"] [data-slot="section-header"]',
  "reviews-header": '[data-slot="reviews"] [data-slot="section-header"]',
  ...Object.fromEntries([1, 2, 3, 4].map((n) => [`review-card-${n - 1}`, `[data-slot="review-list"] > :nth-child(${n})`])),
  "nav-item-selected": '[data-slot="nav-item"][aria-current="page"]',
};
const slotSelector = (slot: string) =>
  SLOT_SELECTORS[slot] ?? (slot.startsWith("skeleton-") ? '[data-slot="skeleton"]' : `[data-slot="${slot}"]`);
/** Skeleton slots are numbered; they are told apart by their order on the page. */
const slotNth = (slot: string) => (slot.startsWith("skeleton-") ? Number(slot.slice("skeleton-".length)) : undefined);

async function frames(browser: Browser): Promise<Ctx> {
  const coach = await session(browser, BASE, COACH);
  const trainee = await session(browser, BASE, TRAINEE);
  // Frames are measured at device scale 2 for the same reason as the gallery (see components).
  const ctx: Ctx = { base: BASE, coach, trainee, seeded: await seed(coach, BASE) };
  const all = scenes(ctx);
  let shared = false;
  for (const scene of [...all.filter((s) => !s.afterShare), ...all.filter((s) => s.afterShare)]) {
    if (scene.afterShare && !shared) {
      ctx.ulCoached = (await shareUlUfb(coach, trainee, BASE, ctx.seeded)).coached;
      shared = true;
    }
    const target = targets.frames[scene.frame];
    if (!target) continue;
    const section: Section = { name: scene.frame, diffs: [] };
    sections.push(section);
    const who = scene.who === "coach" ? coach : trainee;
    const page = await who.context.newPage();
    page.setDefaultTimeout(8000);
    // A dialog drawn taller than the viewport is measured at its drawn size: the app would
    // otherwise cap it and scroll its body.
    const drawn = (target.slots.dialog as Spec | undefined)?.h ?? 0;
    await page.setViewportSize({ width: target.viewport[0], height: Math.max(target.viewport[1], drawn + 32) });
    try {
      for (const [i, step] of scene.steps.entries()) {
        await step.act(page);
        if (i === 0) {
          section.shot = `${scene.frame}.app.png`;
          await page.screenshot({ path: join(OUT, section.shot), fullPage: true });
        }
        // A step's slots count only where the frame draws them (a mobile frame may lack a menu).
        const slots = (step.slots ?? Object.keys(target.slots).filter((s) => !scene.steps.some((o) => o.slots?.includes(s)))).filter(
          (s) => s in target.slots,
        );
        const probes: Probe[] = slots.map((slot) => ({ key: slot, selector: slotSelector(slot), origin: step.origin, within: step.within }));
        const got = await measure(page, probes);
        if (step.originAt) {
          for (const m of Object.values(got)) {
            if (m) {
              m.x += step.originAt[0];
              m.y += step.originAt[1];
            }
          }
        }
        for (const slot of slots) {
          section.diffs.push(...compare(slot, target.slots[slot] as Spec, got[slot] ?? null, { box: true }));
        }
      }
    } catch (e) {
      section.error = (e as Error).message.split("\n")[0];
    }
    await page.close({ runBeforeUnload: false });
  }
  return ctx;
}

// ---- Feature 007 frames ----

/** Runs the jobs a few at a time: each has a page of its own, so they do not affect each other. */
async function pool(jobs: (() => Promise<void>)[], size = 4) {
  const queue = [...jobs];
  await Promise.all(
    Array.from({ length: size }, async () => {
      for (let job = queue.shift(); job; job = queue.shift()) await job();
    }),
  );
}

async function frames007(browser: Browser) {
  await seed007(browser, BASE, process.env.DATABASE_URL ?? "postgresql://pwr:pwr@db:5432/pwr_bldr");
  const who = {
    coach: await session(browser, BASE, "coach@example.com", [1440, 900], FIXED_CLOCK),
    trainee: await session(browser, BASE, "trainee@example.com", [1440, 900], FIXED_CLOCK),
  };
  const jobs: (() => Promise<void>)[] = [];

  for (const scene of scenes007()) {
    const target = targets.frames[scene.frame];
    if (!target) continue;
    // Added here, not in the job, so that the report keeps this order.
    const section: Section = { name: scene.frame, diffs: [] };
    sections.push(section);
    jobs.push(async () => {
      const page = await who[scene.who].context.newPage();
      page.setDefaultTimeout(8000);
      await page.setViewportSize({ width: target.viewport[0], height: target.viewport[1] });
      try {
        for (const [i, step] of scene.steps.entries()) {
          await step.act(page);
          if (i === 0) {
            section.shot = `${scene.frame}.app.png`;
            await page.screenshot({ path: join(OUT, section.shot), fullPage: true });
          }
          const slots = (step.slots ?? Object.keys(target.slots).filter((s) => !scene.steps.some((o) => o.slots?.includes(s)))).filter(
            (s) => s in target.slots,
          );
          const probes: Probe[] = slots.map((slot) => ({ key: slot, selector: slotSelector(slot), origin: step.origin, within: step.within }));
          const got = await measure(page, probes);
          for (const slot of slots) {
            section.diffs.push(...compare(slot, target.slots[slot] as Spec, got[slot] ?? null, { box: true }));
            const [texts, marks] = [target.texts?.[slot], target.marks?.[slot]];
            if (!texts && !marks) continue;
            const selector = `${step.within ? `${step.within} ` : ""}${slotSelector(slot)}`;
            const height = slot === "breakdown" ? target.slots[slot]!.h : undefined;
            section.diffs.push(...(await compareContent(page, slot, selector, { texts, marks, height })));
          }
        }
      } catch (e) {
        section.error = (e as Error).message.split("\n")[0];
      }
      await page.close({ runBeforeUnload: false });
    });
  }

  // Surfaces with no frame: screenshots into frames/undrawn/ for review by eye.
  const dir = join(OUT, "undrawn");
  mkdirSync(dir, { recursive: true });
  for (const surface of undrawn007) {
    for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      jobs.push(async () => {
        const page = await who[surface.who].context.newPage();
        page.setDefaultTimeout(8000);
        await page.setViewportSize(viewport);
        try {
          await surface.act(page);
          // A very long page (a program of many weeks) is past what a screenshot can hold: take the top of it.
          const tall = (await page.evaluate("document.documentElement.scrollHeight")) as number;
          await page.screenshot({ path: join(dir, `${surface.name}.${viewport.width}.app.png`), fullPage: tall <= 12000 });
        } catch (e) {
          sections.push({ name: `undrawn/${surface.name}.${viewport.width}`, diffs: [], error: (e as Error).message.split("\n")[0] });
        }
        await page.close({ runBeforeUnload: false });
      });
    }
  }

  // Widths 390 to 1920 and the Tab pass over the drawn screens (SC-005, FR-011).
  const widths: Section = { name: "Widths 390 to 1920 (SC-005)", diffs: [] };
  const keyboard: Section = { name: "Keyboard (FR-011)", diffs: [] };
  sections.push(widths, keyboard);
  for (const scene of scenes007().filter((s) => !s.frame.endsWith("mobile") && s.frame !== "nav-drawer")) {
    jobs.push(async () => {
      const page = await who[scene.who].context.newPage();
      page.setDefaultTimeout(8000);
      await page.setViewportSize({ width: 1440, height: 900 });
      const add = (section: Section, problems: string[]) => {
        for (const actual of new Set(problems)) section.diffs.push({ slot: scene.frame, prop: "audit", expected: "none", actual });
      };
      try {
        await scene.steps[0]!.act(page);
        add(widths, await auditWidths(page));
        for (const width of [1440, 390]) {
          await page.setViewportSize({ width, height: 900 });
          await page.evaluate("document.querySelectorAll('[data-audit-seen]').forEach((e) => e.removeAttribute('data-audit-seen'))");
          add(keyboard, (await auditKeyboard(page)).map((p) => `${width} px: ${p}`));
        }
      } catch (e) {
        add(widths, [`could not reach the screen: ${(e as Error).message.split("\n")[0]}`]);
      }
      await page.close({ runBeforeUnload: false });
    });
  }
  await pool(jobs);
}

// ---- Feature 008 frames ----

async function frames008(browser: Browser) {
  // Widths, the Tab pass and 44 px touch targets over every screen and dialog reached (008 T103).
  const widths: Section = { name: "Widths 390 to 1920", diffs: [] };
  const keyboard: Section = { name: "Keyboard", diffs: [] };
  const touch: Section = { name: "Touch targets", diffs: [] };
  const audit = async (page: Page, name: string) => {
    const add = (section: Section, problems: string[]) => {
      for (const actual of new Set(problems)) section.diffs.push({ slot: name, prop: "audit", expected: "none", actual });
    };
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      add(widths, await auditWidths(page));
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 900 });
        await page.evaluate("document.querySelectorAll('[data-audit-seen]').forEach((e) => e.removeAttribute('data-audit-seen'))");
        add(keyboard, (await auditKeyboard(page)).map((p) => `${width} px: ${p}`));
      }
      add(touch, await auditTouch(page));
    } catch (e) {
      add(widths, [`could not audit: ${(e as Error).message.split("\n")[0]}`]);
    }
  };
  // A seed that cannot finish (a screen or route not built yet) is reported, and the frames are still
  // tried: each fails on its own (FR-076).
  const seeded = await seed008(browser, BASE, process.env.DATABASE_URL ?? "postgresql://pwr:pwr@db:5432/pwr_bldr").then(
    () => null,
    (e: Error) => e.message.split("\n")[0]!,
  );
  if (seeded) sections.push({ name: "Seed", diffs: [], error: seeded });
  // Signed in as the seeded coach; when the seed could not register, every frame fails on its own.
  const coach = await browser.newContext({ baseURL: BASE, deviceScaleFactor: 2, timezoneId: "UTC" });
  await coach.clock.setFixedTime(new Date(FIXED_CLOCK + "Z"));
  await coach.request.post(`${BASE}/api/auth/login`, { data: { email: COACH008, password: PASSWORD008 } }).catch(() => null);
  await passSecondStep(coach.request).catch(() => null);
  const contextFor = async (who: "coach" | "anonymous") =>
    who === "coach" ? coach : anonymous();
  /** A context with no cookies, its clock fixed like the signed-in one. */
  const anonymous = async () => {
    const context = await browser.newContext({ baseURL: BASE, deviceScaleFactor: 2, timezoneId: "UTC" });
    await context.clock.setFixedTime(new Date(FIXED_CLOCK + "Z"));
    return context;
  };

  for (const scene of scenes008()) {
    const target = targets.frames[scene.frame];
    if (!target) continue;
    const section: Section = { name: scene.frame, diffs: [] };
    sections.push(section);
    const context = await contextFor(scene.who);
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    await page.setViewportSize({ width: target.viewport[0], height: target.viewport[1] });
    try {
      for (const [i, step] of scene.steps.entries()) {
        await step.act(page);
        if (i === 0) {
          section.shot = `${scene.frame}.app.png`;
          await page.screenshot({ path: join(OUT, section.shot), fullPage: true });
        }
        const slots = Object.keys(target.slots);
        const probes: Probe[] = slots.map((slot) => ({
          key: slot,
          selector: slotSelector(slot),
          nth: slotNth(slot),
          within: scene.dialog,
          origin: scene.dialog,
        }));
        const got = await measure(page, probes);
        for (const slot of slots) {
          section.diffs.push(...compare(slot, target.slots[slot] as Spec, got[slot] ?? null, { box: true }));
          const texts = target.texts?.[slot];
          // A slot that is itself one text lists none: its box and style are compared above.
          if (texts?.length) section.diffs.push(...(await compareContent(page, slot, slotSelector(slot), { texts })));
        }
      }
      // Loading frames have nothing to work yet; the mobile frames are the same screens.
      if (!scene.frame.startsWith("loading-") && !scene.frame.endsWith("-mobile")) await audit(page, scene.frame);
    } catch (e) {
      section.error = (e as Error).message.split("\n")[0];
    }
    await page.close({ runBeforeUnload: false });
  }

  // Not a frame: a real passkey in the browser, which no other test reaches (008 T086).
  const passkeyFailed = await passkeyCheck(browser, BASE).then(
    () => null,
    (e: Error) => e.message.split("\n")[0]!,
  );
  sections.push({ name: "passkey", diffs: [], ...(passkeyFailed ? { error: passkeyFailed } : {}) });
  console.log(passkeyFailed ? `passkey: ${passkeyFailed}` : "passkey: set up, log out and log in worked");

  const dir = join(OUT, "undrawn");
  mkdirSync(dir, { recursive: true });
  for (const surface of undrawn008) {
    for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      const page = await (await contextFor(surface.who)).newPage();
      page.setDefaultTimeout(8000);
      await page.setViewportSize(viewport);
      try {
        await surface.act(page);
        await page.screenshot({ path: join(dir, `${surface.name}.${viewport.width}.app.png`) });
        if (viewport.width === 1440) await audit(page, surface.name);
      } catch (e) {
        sections.push({ name: `undrawn/${surface.name}.${viewport.width}`, diffs: [], error: (e as Error).message.split("\n")[0] });
      }
      await page.close({ runBeforeUnload: false });
    }
  }
  sections.push(widths, keyboard, touch);
}

// ---- Feature 009 frames ----

const DATABASE_URL = () => process.env.DATABASE_URL ?? "postgresql://pwr:pwr@db:5432/pwr_bldr";

/** A seed that fails is reported, and the frames are still opened, so that each one says what it lacks. */
async function seeding<T>(name: string, run: () => Promise<T>): Promise<T | undefined> {
  try {
    return await run();
  } catch (e) {
    sections.push({ name, diffs: [], error: (e as Error).message.split("\n")[0] });
    return undefined;
  }
}

const NO_PROGRAMS: Seeded009 = { draft: "0", bare: "0", published: "0", plain: "0", shared: "0", coached: "0", ended: "0" };

async function frames009(browser: Browser) {
  const enter = async (w: Who) => {
    const who = await session(browser, BASE, PEOPLE[w], [1440, 900], CLOCK);
    const { user } = (await (await who.api.get(`${BASE}/api/auth/me`)).json()) as { user: { id: string } };
    await who.context.addInitScript(
      ([key, value]) => (globalThis as unknown as { localStorage: Storage }).localStorage.setItem(key!, value!),
      [`pwr-bldr:display:${user.id}`, JSON.stringify({ distanceUnit: "yd", rounding: {} })],
    );
    return who;
  };
  // Scenes run side by side: the first one signs a person in, and the others wait for that.
  const signedIn = new Map<Who, ReturnType<typeof enter>>();
  const signIn = (w: Who) => {
    const entering = signedIn.get(w) ?? enter(w);
    signedIn.set(w, entering);
    return entering;
  };

  const run = async (scene: Scene009) => {
    const target = targets.frames[scene.frame];
    if (!target) return;
    const section: Section = { name: scene.frame, diffs: [] };
    sections.push(section);
    const page = await (await signIn(scene.who)).context.newPage();
    page.setDefaultTimeout(8000);
    // As in 006: a dialog drawn taller than the viewport is measured at its drawn size.
    const drawn = (target.slots.dialog as Spec | undefined)?.h ?? 0;
    await page.setViewportSize({ width: target.viewport[0], height: Math.max(target.viewport[1], drawn + 32) });
    try {
      for (const [i, step] of scene.steps.entries()) {
        try {
          await step.act(page);
        } finally {
          // The screenshot shows how far the steps got.
          if (i === 0) {
            section.shot = `${scene.frame}.app.png`;
            await page.screenshot({ path: join(OUT, section.shot), fullPage: true });
          }
        }
        const slots = Object.keys(target.slots);
        // A confirmation opened from a dialog lies over it: the drawn dialog is the confirmation.
        const confirming = (await page.locator('[role="alertdialog"]').count()) > 0;
        const selectorOf = (slot: string) =>
          !confirming || !slot.startsWith("dialog")
            ? slotSelector(slot)
            : slot === "dialog"
              ? '[role="alertdialog"]'
              : `[role="alertdialog"] ${slotSelector(slot)}`;
        const probes: Probe[] = slots.map((slot) => ({
          key: slot,
          selector: selectorOf(slot),
          origin: confirming && step.origin === slotSelector("dialog") ? '[role="alertdialog"]' : step.origin,
          // The drawer holds only the navigation; a menu opened from a header is outside it.
          within: step.within,
          nth: slotNth(slot),
        }));
        const got = await measure(page, probes);
        for (const slot of slots) {
          section.diffs.push(...compare(slot, target.slots[slot] as Spec, got[slot] ?? null, { box: true }));
          const texts = target.texts?.[slot];
          if (!texts) continue;
          const selector = `${step.within ? `${step.within} ` : ""}${selectorOf(slot)}`;
          section.diffs.push(...(await compareContent(page, slot, selector, { texts })));
        }
      }
    } catch (e) {
      section.error = (e as Error).message.split("\n")[0];
    }
    await page.close({ runBeforeUnload: false });
  };

  // The Hub frames count the public programs, so they are measured before the others are added.
  await seeding("Seed · Hub", () => seedHub(browser, BASE, DATABASE_URL()));
  const hubScenes = scenes009(NO_PROGRAMS).hub;
  await pool(hubScenes.map((s) => () => run(s)));

  // Widths 390 to 1920 and the Tab pass over the drawn screens (SC-009).
  const widths: Section = { name: "Widths 390 to 1920", diffs: [] };
  const keyboard: Section = { name: "Keyboard", diffs: [] };
  const audit = (scenes: Scene009[]) =>
    pool(
      scenes
        .filter((s) => !s.frame.endsWith("mobile") && s.frame !== "nav-drawer")
        .map((scene) => async () => {
          const page = await (await signIn(scene.who)).context.newPage();
          page.setDefaultTimeout(8000);
          await page.setViewportSize({ width: 1440, height: 900 });
          const add = (section: Section, problems: string[]) => {
            for (const actual of new Set(problems)) section.diffs.push({ slot: scene.frame, prop: "audit", expected: "none", actual });
          };
          try {
            await scene.steps[0]!.act(page);
            // An open menu or popover keeps Tab inside itself by design: the screen beneath it is what is audited.
            if (await page.locator('[role="menu"], [data-radix-popper-content-wrapper] [role="radiogroup"]').count()) await page.keyboard.press("Escape");
            add(widths, await auditWidths(page));
            for (const width of [1440, 390]) {
              await page.setViewportSize({ width, height: 900 });
              // Some controls move to another place in the page below 768 px: let them settle before tabbing.
              await page.waitForTimeout(500);
              await page.evaluate("document.querySelectorAll('[data-audit-seen]').forEach((e) => e.removeAttribute('data-audit-seen'))");
              add(keyboard, (await auditKeyboard(page)).map((p) => `${width} px: ${p}`));
            }
          } catch (e) {
            add(widths, [`could not reach the screen: ${(e as Error).message.split("\n")[0]}`]);
          }
          await page.close({ runBeforeUnload: false });
        }),
    );
  await audit(hubScenes);
  // The profile counts the coach's public programs, so it too comes before the others are added.
  await seeding("Seed · profile", () => seedProfile(browser, BASE, DATABASE_URL()));
  const profileScenes = scenes009(NO_PROGRAMS).profile;
  await pool(profileScenes.map((s) => () => run(s)));
  await audit(profileScenes);
  const seeded = (await seeding("Seed · programs", () => seedPrograms(browser, BASE, DATABASE_URL()))) ?? NO_PROGRAMS;
  const programScenes = scenes009(seeded).programs;
  await pool(programScenes.map((s) => () => run(s)));
  await audit(programScenes);
  // Jobs run a few at a time, so put the report back in a fixed order.
  sections.sort((a, b) => a.name.localeCompare(b.name));

  const dir = join(OUT, "undrawn");
  mkdirSync(dir, { recursive: true });
  await pool(
    undrawn009(seeded).flatMap((surface) =>
      [{ width: 1440, height: 900 }, { width: 390, height: 844 }].map((viewport) => async () => {
        const page = await (await signIn(surface.who)).context.newPage();
        page.setDefaultTimeout(8000);
        await page.setViewportSize(viewport);
        try {
          await surface.act(page);
          await page.screenshot({ path: join(dir, `${surface.name}.${viewport.width}.app.png`) });
        } catch (e) {
          sections.push({ name: `undrawn/${surface.name}.${viewport.width}`, diffs: [], error: (e as Error).message.split("\n")[0] });
        }
        await page.close({ runBeforeUnload: false });
      }),
    ),
  );
  sections.push(widths, keyboard);
}

// ---- Surfaces with no frame ----

/** Screenshots every undrawn surface at both widths, for review by eye (FR-013). */
async function undrawn(browser: Browser, ctx: Ctx) {
  const newcomer = await session(browser, BASE, "newcomer@example.com");
  const dir = join(OUT, "undrawn");
  mkdirSync(dir, { recursive: true });
  for (const surface of surfaces(ctx)) {
    for (const viewport of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
      const name = `${surface.name}.${viewport.width}`;
      const context =
        surface.who === "anonymous"
          ? await browser.newContext({ baseURL: BASE })
          : (surface.who === "coach" ? ctx.coach : newcomer).context;
      const page = await context.newPage();
      page.setDefaultTimeout(8000);
      await page.setViewportSize(viewport);
      try {
        await surface.act(page);
        await page.evaluate("document.fonts.ready");
        await page.screenshot({ path: join(dir, `${name}.app.png`) });
      } catch (e) {
        sections.push({ name: `undrawn/${name}`, diffs: [], error: (e as Error).message.split("\n")[0] });
      }
      await page.close({ runBeforeUnload: false });
      if (surface.who === "anonymous") await context.close();
    }
  }
}

// ---- Widths and keyboard ----

/** Runs audit.ts over every screen the frames and the undrawn surfaces reach. */
async function audit(browser: Browser, ctx: Ctx) {
  const widths: Section = { name: "Widths 390 to 1920 (SC-005)", diffs: [] };
  const keyboard: Section = { name: "Keyboard (FR-011)", diffs: [] };
  sections.push(widths, keyboard);
  const newcomer = await session(browser, BASE, "newcomer@example.com");
  const screens = [
    ...scenes(ctx)
      .filter((s) => !s.frame.endsWith("-mobile"))
      .map((s) => ({ name: s.frame, who: s.who as string, act: s.steps[0]!.act })),
    ...surfaces(ctx),
  ];
  for (const screen of screens) {
    const context =
      screen.who === "anonymous"
        ? await browser.newContext({ baseURL: BASE })
        : { coach: ctx.coach, trainee: ctx.trainee, newcomer }[screen.who as "coach"].context;
    const page = await context.newPage();
    page.setDefaultTimeout(8000);
    await page.setViewportSize({ width: 1440, height: 900 });
    const add = (section: Section, problems: string[]) => {
      for (const actual of new Set(problems)) section.diffs.push({ slot: screen.name, prop: "audit", expected: "none", actual });
    };
    try {
      await screen.act(page);
      add(widths, await auditWidths(page));
      for (const width of [1440, 390]) {
        await page.setViewportSize({ width, height: 900 });
        await page.evaluate("document.querySelectorAll('[data-audit-seen]').forEach((e) => e.removeAttribute('data-audit-seen'))");
        add(keyboard, (await auditKeyboard(page)).map((p) => `${width} px: ${p}`));
      }
    } catch (e) {
      add(widths, [`could not reach the screen: ${(e as Error).message.split("\n")[0]}`]);
    }
    await page.close({ runBeforeUnload: false });
    if (screen.who === "anonymous") await context.close();
  }
}

// ---- Report ----

function report(): number {
  let open = 0;
  const lines = [
    "# Visual check report",
    "",
    `Generated ${new Date().toISOString()} against ${BASE}. Geometry within 1 px; colour and type exact.`,
    `Targets: \`apps/web/tests/visual/${fileOf("targets")}\`. Accepted differences: \`apps/web/tests/visual/${fileOf("accepted")}\`.`,
    "",
  ];
  const summary: string[] = ["| Section | Differences | Accepted | Proposed | Status |", "|---|---|---|---|---|"];
  const body: string[] = [];
  for (const s of sections) {
    const rows = s.diffs.map((d) => ({ d, a: acceptedBy(s.name, d) }));
    const bad = rows.filter((r) => !r.a).length + (s.error ? 1 : 0);
    open += bad;
    const proposed = rows.filter((r) => r.a?.status?.startsWith("proposed")).length;
    summary.push(`| ${s.name} | ${bad} | ${rows.filter((r) => r.a).length - proposed} | ${proposed} | ${bad ? "✗" : "✓"} |`);
    body.push(`## ${s.name}`, "");
    if (s.shot) body.push(`Screenshot: \`${s.shot}\``, "");
    if (s.error) body.push(`**Could not reach the drawn state:** ${s.error.replace(/\|/g, "\\|")}`, "");
    if (rows.length) {
      body.push("| Slot | Property | Design | App | Accepted |", "|---|---|---|---|---|");
      for (const { d, a } of rows) {
        const esc = (v: string) => v.replace(/\|/g, "\\|");
        const runs = d.textWidth ? ` (${d.textWidth.runs} text runs)` : "";
        body.push(`| ${d.slot} | ${d.prop} | ${esc(d.expected)} | ${esc(d.actual)}${runs} | ${a ? `#${a.id}${a.status?.startsWith("proposed") ? " (proposed)" : ""}` : ""} |`);
      }
      body.push("");
    } else if (!s.error) body.push("No differences.", "");
  }
  // The design owner's sign-off is written by hand, so it is copied in rather than lost on a rerun.
  const review = join(OUT, "review.md");
  if ((f007 || f008 || f009) && existsSync(review)) body.push(readFileSync(review, "utf8").trimEnd(), "");
  writeFileSync(join(OUT, "report.md"), [...lines, ...summary, "", ...body].join("\n"));
  return open;
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  await waitForApp();
  const browser = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {});
  try {
    if (f007) await frames007(browser);
    if (f008) await frames008(browser);
    if (f009) await frames009(browser);
    const f006 = !f007 && !f008 && !f009;
    if (f006 && only !== "frames") await components(browser);
    if (f006 && only !== "components") {
      const ctx = await frames(browser);
      await undrawn(browser, ctx);
      await audit(browser, ctx);
    }
  } finally {
    await browser.close();
  }
  const open = report();
  console.log(`visual check: ${open} open difference(s); see ${join(OUT, "report.md")}`);
  for (const s of sections) console.log(`  ${s.name}: ${s.error ? "ERROR " + s.error : s.diffs.length + " diff(s)"}`);
  process.exit(open ? 1 : 0);
}

main().catch((e) => {
  console.error(e);
  process.exit(2);
});
