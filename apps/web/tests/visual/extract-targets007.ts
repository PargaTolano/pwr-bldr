// Builds targets.007.json from figcraft `get_node` dumps of the design file (feature 007, research R12).
//
//   pnpm --filter @pwr-bldr/web exec tsx tests/visual/extract-targets007.ts <dashboard-page.json> <trainees-page.json>
//
// The pages are "Trainee Dashboard" (node 5546) and "Trainees" (7614), depth 14. The sidenav and drawer
// frames ("Sidenav — states" 7506, "Nav drawer · Mobile" 7465) are small and written by hand below.
// `targets.json` (feature 006) is not touched.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Box, DesignNode, Mark, Spec, Targets, TextTarget } from "./design";
import { here, solid, spec, textSpec } from "./extract-targets";

/** Design node name → data-slot. The first visible match in depth-first order wins. */
const SLOTS: [RegExp, string][] = [
  [/^Top bar$/, "mobile-top-bar"],
  [/^Main$/, "main"],
  [/^Page header$/, "page-header"],
  [/^Units$/, "units"],
  [/^Filters$/, "filters"],
  [/^Toolbar$/, "toolbar"],
  [/^Filter$/, "filter"],
  [/^Search field$/, "search-field"],
  [/^Stat tiles$/, "stat-tiles"],
  [/^Chart · Est\. 1RM$/, "chart-e1rm"],
  [/^Chart · Volume histogram$/, "chart-metric"],
  [/^Execution$/, "execution"],
  [/^Chart · Set outcomes$/, "chart-outcomes"],
  [/^Chart · RPE$/, "chart-effort"],
  [/^Breakdown$/, "breakdown"],
  [/^Table$/, "data-table"],
  [/^Row · /, "data-table-row"],
  [/^Tooltip$/, "chart-tooltip"],
];

/** Slots whose texts are compared one by one. Together they hold every text beside the sidenav, once. */
const TEXT_SLOTS = [
  "mobile-top-bar", "page-header", "toolbar", "filters", "stat-tiles", "chart-e1rm", "chart-metric",
  "chart-outcomes", "chart-effort", "chart-tooltip", "breakdown", "data-table",
];

const FRAMES: Record<string, string> = {
  "Trainee Dashboard": "trainee-dashboard",
  "Trainee Dashboard · Mobile": "trainee-dashboard-mobile",
  "Trainee list": "trainee-list",
  "Trainee list · Mobile": "trainee-list-mobile",
  "Trainee dashboard · Coach view": "coach-view",
  "Trainee dashboard · Coach view · Mobile": "coach-view-mobile",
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
      // The tooltip is a slot of its own, drawn over its chart.
      if (!visible(c) || c.name === "Tooltip") continue;
      if (c.type === "TEXT" && c.characters?.trim()) out.push({ text: c.characters.trim(), ...textSpec(c), box: inside(c, slot) });
      walk(c);
    }
  })(slot);
  return out;
}

/** The marks of a chart. The design's plots are pasted from Recharts, so its group names tell them apart. */
function marksOf(slot: DesignNode): Mark[] {
  const out: Mark[] = [];
  (function walk(n: DesignNode, within: "bar" | null) {
    for (const c of n.children ?? []) {
      if (!visible(c) || c.name === "Tooltip") continue;
      const bar = within ?? (c.name.startsWith("recharts-bar") ? "bar" : null);
      const leaf = !c.children?.length;
      if (leaf && c.name.startsWith("recharts-line")) {
        out.push({ kind: "line", box: inside(c, slot), color: solid(c.strokes) ?? "", dash: (c.dashes ?? []).join(" ") });
      } else if (leaf && bar) out.push({ kind: "bar", box: inside(c, slot), color: solid(c.fills) ?? "" });
      else if (c.type === "ELLIPSE") out.push({ kind: "dot", box: inside(c, slot), color: solid(c.fills) ?? "" });
      else if (c.type === "LINE") {
        const mark: Mark = { kind: "grid", box: inside(c, slot), color: solid(c.strokes) ?? "" };
        // The axis is drawn over the lowest grid line.
        if (!out.some((m) => m.kind === "grid" && m.box.y === mark.box.y)) out.push(mark);
      }
      walk(c, bar);
    }
  })(slot, null);
  return out;
}

function frameSlots(frame: DesignNode) {
  const slots: Record<string, Spec> = {};
  const nodes: Record<string, DesignNode> = {};
  (function walk(n: DesignNode) {
    for (const c of n.children ?? []) {
      if (!visible(c)) continue;
      const hit = SLOTS.find(([re]) => re.test(c.name));
      // Inside a chart card, "Table"/"Row" etc. are not repeated; the first match is the slot.
      if (hit && !slots[hit[1]]) {
        slots[hit[1]] = spec(c, frame);
        nodes[hit[1]] = c;
      }
      walk(c);
    }
  })(frame);
  const texts: Record<string, TextTarget[]> = {};
  const marks: Record<string, Mark[]> = {};
  for (const slot of TEXT_SLOTS) {
    const node = nodes[slot];
    // The dashboard's table is inside "breakdown".
    if (!node || (slot === "data-table" && nodes.breakdown)) continue;
    texts[slot] = textsOf(node);
    if (slot === "mobile-top-bar") for (const t of texts[slot]) delete t.box;
    if (slot.startsWith("chart-") && slot !== "chart-tooltip") marks[slot] = marksOf(node);
  }
  return { slots, texts, marks };
}

const box = (x: number, y: number, w: number, h: number) => ({ x, y, w, h });
const line = "#0f405e";
const none = { radius: 0, bg: "transparent", border: null, shadow: false };

/** "Sidenav — states" (Coach, node 7509 at 216 × 900), written from the design. */
function sidenavSlots(width: number, height: number, prefix: string): Record<string, Spec> {
  const inner = width - 25; // 12 + 12 padding and the 1 px right border
  return {
    [prefix]: {
      node: "7509 Sidenav",
      box: box(0, 0, width, height),
      pad: [16, 12, 16, 12],
      gap: 16,
      radius: 0,
      bg: "#08151f",
      border: { color: line, widths: [0, 1, 0, 0] },
      shadow: false,
    },
    brand: { node: "7511 Brand", box: box(12, 16, inner, 24), pad: [0, 12, 0, 12], gap: 8, ...none },
    // Drawn below the workspace switcher (54 + 16): accepted difference, the app has no switcher.
    "nav-links": { node: "7524 Links", box: box(12, 126, inner, 140), gap: 4, ...none },
    "session-bar": {
      node: "7537 Session bar",
      box: box(12, height - 125, inner, 109),
      pad: [12, 0, 0, 0],
      gap: 12,
      radius: 0,
      bg: "transparent",
      border: { color: line, widths: [1, 0, 0, 0] },
      shadow: false,
    },
  };
}

const inter = (text: string, size: number, weight: number, lh: number, color: string, letterSpacing = 0): TextTarget => ({
  text, family: "Inter", size, weight, lh, color, letterSpacing,
});

/** The parts of the rail that carry colour, and its texts, for the coach on Programs (nodes 7510–7547). */
const NAV_PARTS: Record<string, Spec> = {
  "nav-item-selected": {
    node: "7525 Programs link",
    h: 44,
    pad: [0, 12, 0, 12],
    gap: 8,
    radius: 8,
    bg: "#0c3046",
    border: null,
    text: inter("", 14, 400, 20, "#f4f5f7"),
    icon: { size: 16, color: "#f4f5f7" },
  },
  "session-avatar": { node: "7539 Profile picture", w: 36, h: 36, radius: 9999, bg: "#0f6a64", text: inter("", 13, 500, 16, "#f4f5f7") },
};
const NAV_TEXTS: Record<string, TextTarget[]> = {
  brand: [inter("pwr-bldr", 14, 600, 20, "#f4f5f7")],
  "nav-links": [
    inter("Programs", 14, 400, 20, "#f4f5f7"),
    inter("Progress", 14, 400, 20, "#b4bbc4"),
    inter("Trainees", 14, 400, 20, "#b4bbc4"),
  ],
  "session-bar": [
    inter("CO", 13, 500, 16, "#f4f5f7"),
    inter("@coach", 14, 600, 20, "#f4f5f7"),
    inter("coach@example.com", 11, 500, 16, "#b4bbc4", 0.44),
    inter("Log out", 13, 500, 16, "#f4f5f7"),
  ],
};

function main() {
  const [dashboardPath, traineesPath] = process.argv.slice(2);
  if (!dashboardPath || !traineesPath) {
    console.error("usage: extract-targets007.ts <dashboard-page.json> <trainees-page.json>");
    process.exit(2);
  }
  const targets: Targets = { frames: {}, components: {} };
  for (const path of [dashboardPath, traineesPath]) {
    const page = JSON.parse(readFileSync(path, "utf8")) as DesignNode;
    for (const frame of page.children ?? []) {
      const name = FRAMES[frame.name];
      if (!name) continue;
      const mobile = (frame.width ?? 0) <= 400;
      targets.frames[name] = { viewport: mobile ? [390, 844] : [1440, 900], ...frameSlots(frame) };
    }
  }
  targets.frames["sidenav-states"] = { viewport: [1440, 900], slots: { ...sidenavSlots(216, 900, "sidenav"), ...NAV_PARTS }, texts: NAV_TEXTS };
  targets.frames["nav-drawer"] = {
    viewport: [390, 844],
    slots: {
      ...sidenavSlots(280, 844, "sidenav"),
      ...NAV_PARTS,
      "nav-scrim": { node: "7466 Scrim", box: box(0, 0, 390, 844), radius: 0, bg: "#000000a3", border: null, shadow: false },
    },
    texts: NAV_TEXTS,
  };
  const out = join(here, "targets.007.json");
  writeFileSync(out, JSON.stringify(targets, null, 2) + "\n");
  console.log(`wrote ${out}: ${Object.keys(targets.frames).length} frames`);
}

main();
