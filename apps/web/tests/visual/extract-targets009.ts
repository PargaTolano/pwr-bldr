// Builds targets.009.json from figcraft `get_node` dumps of the design file (feature 009, T001).
//
//   tsx tests/visual/extract-targets009.ts <programs-page.json> <hub-page.json> <profile-page.json> <loading-page.json>
//
// The pages are "Programs" (node 405), "Hub" (17348), the public profile's (9104) and "Loading states"
// (10866), depth 14. `targets.json` and
// `targets.007.json` are not touched.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Box, DesignNode, FrameTargets, Spec, Targets, TextTarget } from "./design";
import { here, index, spec, textSpec } from "./extract-targets";

/** Design node name → data-slot. The first visible match in depth-first order wins. */
const SLOTS: [RegExp, string][] = [
  [/^Main$/, "main"],
  [/^Page header$/, "page-header"],
  [/^Program header$/, "program-header"],
  [/^Program stats$/, "program-stats"],
  [/^Visibility select$/, "visibility-select"],
  [/^Visibility$/, "visibility-tag"],
  [/^Tags$/, "program-tags"],
  [/^Tag input$/, "tag-input"],
  [/^Visibility menu$/, "visibility-menu"],
  [/^Rate menu$/, "rate-menu"],
  [/^Notice$/, "notice"],
  [/^Search field$/, "search-field"],
  [/^Sort control$/, "sort-control"],
  [/^Tag filter$/, "tag-filter"],
  [/^Tag menu$/, "tag-menu"],
  [/^Program card$/, "program-card"],
  [/^Load more$/, "load-more"],
  [/^Empty state$/, "empty-state"],
];
/** Names that only mean this on the profile frames: a program card draws a "Rating" too. */
const PROFILE_SLOTS: [RegExp, string][] = [
  [/^Profile header$/, "profile-header"],
  [/^Profile picture$/, "profile-picture"],
  [/^Rating summary$/, "rating-summary"],
  [/^Rating$/, "rating"],
  [/^Featured programs$/, "featured-programs"],
  [/^Grid$/, "program-grid"],
  [/^Reviews$/, "reviews"],
  [/^Breakdown$/, "rating-breakdown"],
  [/^Review list$/, "review-list"],
];

/** Slots whose texts are compared one by one. */
const TEXT_SLOTS = new Set([
  "page-header", "program-header", "sort-control", "tag-filter", "tag-menu", "program-card", "empty-state",
  "visibility-menu", "rate-menu", "notice", "tag-input", "dialog", "profile-header", "rating-breakdown",
]);

const HUB_FRAMES: Record<string, string> = {
  Hub: "hub",
  "Hub · Filtered by tags": "hub-filtered",
  "Hub · Tag menu open": "hub-tag-menu",
  "Hub · No results": "hub-empty",
  "Hub · Mobile": "hub-mobile",
  "Hub · Filtered by tags · Mobile": "hub-filtered-mobile",
};

/** Program screens: only the parts this feature changes. The rest is covered by feature 006. */
const SCREENS: Record<string, string> = {
  "Program editor": "program-editor",
  "Program editor · Mobile": "program-editor-mobile",
  "Program Trainee View Mode": "program-owner-view",
  "Program Trainee View Mode · Mobile": "program-owner-view-mobile",
  "Program View and Copy Mode": "program-visitor",
  "Program View and Copy Mode · Mobile": "program-visitor-mobile",
};
const SCREEN_SLOTS = new Set(["program-header", "program-stats", "visibility-select", "visibility-tag", "program-tags", "tag-input"]);

/** The headers drawn one under another in "Program visibility, rating and copying — states" (16391). */
const STATES: Record<string, string> = {
  "Owner · private, select open": "state-owner-private",
  "Visitor · public, rating open": "state-visitor-rating",
  "Visitor · public, already rated": "state-visitor-rated",
  "Shared · private, no copying": "state-shared-private",
  "Trainee · coaching active": "state-trainee-coached",
  "Trainee · coaching ended": "state-coaching-ended",
};

const DIALOGS: Record<number, string> = { 16764: "dialog-make-private", 16801: "dialog-end-coaching" };

/** "Program tags — edit states" (19103): the field in each state, and the open menu. */
const TAG_STATES: Record<string, string> = { "No tags": "tags-empty", Typing: "tags-typing", Full: "tags-full" };

const PROFILE_FRAMES: Record<string, string> = {
  "Profile · Public view": "profile",
  "Profile · Public view · Mobile": "profile-mobile",
  "Loading · Public profile": "profile-loading",
  "Loading · Public profile · Mobile": "profile-loading-mobile",
};

const visible = (n: DesignNode) => n.visible !== false && n.opacity !== 0;
const round = (v: number) => Math.round(v * 100) / 100;
const inside = (n: DesignNode, slot: DesignNode): Box => {
  const [a, b] = [n.absoluteBounds!, slot.absoluteBounds!];
  return { x: round(a.x - b.x), y: round(a.y - b.y), w: round(a.width), h: round(a.height) };
};

function textsOf(slot: DesignNode): TextTarget[] {
  const out: TextTarget[] = [];
  (function walk(n: DesignNode) {
    for (const c of n.children ?? []) {
      if (!visible(c) || c.name === "Caret") continue;
      if (c.type === "TEXT" && c.characters?.trim()) out.push({ text: c.characters.trim(), ...textSpec(c), box: inside(c, slot) });
      walk(c);
    }
  })(slot);
  return out;
}

/** The named slots below `root`, boxes relative to `origin`. */
function collect(root: DesignNode, origin: DesignNode, only?: Set<string>, named = SLOTS) {
  const slots: Record<string, Spec> = {};
  const texts: Record<string, TextTarget[]> = {};
  (function walk(n: DesignNode, self: boolean) {
    for (const c of self ? [n] : (n.children ?? [])) {
      if (!visible(c)) continue;
      const hit = named.find(([re]) => re.test(c.name));
      if (hit && !slots[hit[1]] && (!only || only.has(hit[1]))) {
        slots[hit[1]] = spec(c, origin);
        if (TEXT_SLOTS.has(hit[1])) texts[hit[1]] = textsOf(c);
      }
      walk(c, false);
    }
  })(root, root !== origin);
  return { slots, texts };
}

/** A profile: its two section headers, each review card and each loading block are slots of their own. */
function profile(frame: DesignNode) {
  // Not the rail, whose session bar has a profile picture too.
  const main = frame.children!.find((c) => c.name === "Main")!;
  const { slots, texts } = collect(main, frame, undefined, [...PROFILE_SLOTS, ...SLOTS]);
  // Round, drawn with half its size as radius.
  if (slots["profile-picture"]) slots["profile-picture"].radius = 9999;
  const bar = frame.children!.find((c) => c.name === "Top bar");
  if (bar) slots["mobile-top-bar"] = spec(bar, frame);
  const add = (name: string, node: DesignNode, withTexts: boolean) => {
    slots[name] = spec(node, frame);
    if (withTexts) texts[name] = textsOf(node);
  };
  let [cards, blocks] = [0, 0];
  (function walk(n: DesignNode) {
    for (const c of n.children ?? []) {
      if (!visible(c)) continue;
      if (c.name === "Section header") add(n.name === "Reviews" ? "reviews-header" : "featured-header", c, true);
      if (c.name === "Review card") add(`review-card-${cards++}`, c, true);
      if (c.name === "Skeleton") add(`skeleton-${blocks++}`, c, false);
      walk(c);
    }
  })(frame);
  return { slots, texts };
}

const viewport = (frame: DesignNode): [number, number] => ((frame.width ?? 0) <= 400 ? [390, 844] : [1440, 900]);

/** The sidenav's links now include Hub. The frames also draw the workspace switcher (not built). */
const inter = (text: string, color: string): TextTarget => ({ text, family: "Inter", size: 14, weight: 400, lh: 20, color, letterSpacing: 0 });
const NAV_TEXTS = [inter("Programs", "#f4f5f7"), inter("Hub", "#b4bbc4"), inter("Progress", "#b4bbc4"), inter("Trainees", "#b4bbc4")];
const links = (width: number): Spec => ({
  node: "17366 Links",
  box: { x: 12, y: 126, w: width - 25, h: 188 },
  gap: 4,
  radius: 0,
  bg: "transparent",
  border: null,
  shadow: false,
});

function main() {
  const paths = process.argv.slice(2);
  if (paths.length !== 4) {
    console.error("usage: extract-targets009.ts <programs-page.json> <hub-page.json> <profile-page.json> <loading-page.json>");
    process.exit(2);
  }
  const [programs, hub, profiles, loading] = paths.map((path) => JSON.parse(readFileSync(path, "utf8")) as DesignNode) as [
    DesignNode, DesignNode, DesignNode, DesignNode,
  ];
  const ids = index(programs);
  const frames: Record<string, FrameTargets> = {};

  for (const frame of hub.children ?? []) {
    const name = HUB_FRAMES[frame.name];
    if (name) frames[name] = { viewport: viewport(frame), ...collect(frame, frame) };
  }
  for (const frame of [...(profiles.children ?? []), ...(loading.children ?? [])]) {
    const name = PROFILE_FRAMES[frame.name];
    if (name) frames[name] = { viewport: viewport(frame), ...profile(frame) };
  }
  for (const frame of programs.children ?? []) {
    const name = SCREENS[frame.name];
    if (name) frames[name] = { viewport: viewport(frame), ...collect(frame, frame, SCREEN_SLOTS) };
  }

  for (const state of ids.get(16391)!.children ?? []) {
    const name = STATES[state.name];
    if (!name) continue;
    const header = state.children!.find((c) => c.name === "Program header")!;
    const all = collect(state, header);
    // A menu is anchored to its button by the browser: its size and contents are compared, not its place.
    for (const menu of ["visibility-menu", "rate-menu"]) delete all.slots[menu]?.box;
    frames[name] = { viewport: [1440, 900], ...all };
  }

  for (const [id, name] of Object.entries(DIALOGS)) {
    const node = ids.get(Number(id))!;
    const parts: Record<string, string> = { Header: "dialog-header", Footer: "dialog-footer" };
    const slots: Record<string, Spec> = { dialog: spec(node, node) };
    for (const c of node.children ?? []) if (parts[c.name]) slots[parts[c.name]!] = spec(c, node);
    delete slots.dialog!.box;
    frames[name] = { viewport: [1440, 900], slots, texts: { dialog: textsOf(node) } };
  }

  for (const group of ids.get(19103)!.children ?? []) {
    const name = TAG_STATES[group.name];
    if (!name) continue;
    const all = collect(group, group);
    // Drawn on a sheet 494 wide; the app's field is as wide as the program header gives it.
    for (const slot of Object.values(all.slots)) {
      delete slot.box;
      delete slot.w;
    }
    for (const list of Object.values(all.texts)) for (const t of list) delete t.box;
    frames[name] = { viewport: [1440, 900], ...all };
  }

  frames["sidenav-states"] = { viewport: [1440, 900], slots: { "nav-links": links(216) }, texts: { "nav-links": NAV_TEXTS } };
  frames["nav-drawer"] = { viewport: [390, 844], slots: { "nav-links": links(280) }, texts: { "nav-links": NAV_TEXTS } };

  const targets: Targets = { frames, components: {} };
  const out = join(here, "targets.009.json");
  writeFileSync(out, JSON.stringify(targets, null, 2) + "\n");
  console.log(`wrote ${out}: ${Object.keys(frames).length} frames`);
  for (const [name, f] of Object.entries(frames)) console.log(`  ${name}: ${Object.keys(f.slots).join(", ")}`);
}

main();
