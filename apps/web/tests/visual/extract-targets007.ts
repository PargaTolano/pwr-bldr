// Builds targets.007.json from figcraft `get_node` dumps of the design file (feature 007, research R12).
//
//   pnpm --filter @pwr-bldr/web exec tsx tests/visual/extract-targets007.ts <dashboard-page.json> <trainees-page.json>
//
// The pages are "Trainee Dashboard" (node 5546) and "Trainees" (7614), depth 14. The sidenav and drawer
// frames ("Sidenav — states" 7506, "Nav drawer · Mobile" 7465) are small and written by hand below.
// `targets.json` (feature 006) is not touched.
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { DesignNode, Spec, Targets } from "./design";
import { here, spec } from "./extract-targets";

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

const FRAMES: Record<string, string> = {
  "Trainee Dashboard": "trainee-dashboard",
  "Trainee Dashboard · Mobile": "trainee-dashboard-mobile",
  "Trainee list": "trainee-list",
  "Trainee list · Empty": "trainee-list-empty",
  "Trainee list · Mobile": "trainee-list-mobile",
  "Trainee dashboard · Coach view": "coach-view",
  "Trainee dashboard · Coach view · Mobile": "coach-view-mobile",
};

const visible = (n: DesignNode) => n.visible !== false && n.opacity !== 0;

function frameSlots(frame: DesignNode): Record<string, Spec> {
  const slots: Record<string, Spec> = {};
  (function walk(n: DesignNode) {
    for (const c of n.children ?? []) {
      if (!visible(c)) continue;
      const hit = SLOTS.find(([re]) => re.test(c.name));
      // Inside a chart card, "Table"/"Row" etc. are not repeated; the first match is the slot.
      if (hit && !slots[hit[1]]) slots[hit[1]] = spec(c, frame);
      walk(c);
    }
  })(frame);
  return slots;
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
      targets.frames[name] = { viewport: mobile ? [390, 844] : [1440, 900], slots: frameSlots(frame) };
    }
  }
  targets.frames["sidenav-states"] = { viewport: [1440, 900], slots: sidenavSlots(216, 900, "sidenav") };
  targets.frames["nav-drawer"] = {
    viewport: [390, 844],
    slots: {
      ...sidenavSlots(280, 844, "sidenav"),
      "nav-scrim": { node: "7466 Scrim", box: box(0, 0, 390, 844), radius: 0, bg: "#000000a3", border: null, shadow: false },
    },
  };
  const out = join(here, "targets.007.json");
  writeFileSync(out, JSON.stringify(targets, null, 2) + "\n");
  console.log(`wrote ${out}: ${Object.keys(targets.frames).length} frames`);
}

main();
