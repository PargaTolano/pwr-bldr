// Builds targets.json from figcraft `get_node` dumps of the design file.
//
//   pnpm --filter @pwr-bldr/web exec tsx tests/visual/extract-targets.ts \
//     <programs-page.json> <design-system-page.json>
//
// Each dump is the JSON that figcraft `get_node` returns for a page (depth 14,
// with bounds, fills, strokes, layout, effects and text fields).
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { normColor, type BorderSpec, type DesignNode, type Spec, type Targets, type TextSpec } from "./design";

export const here = dirname(fileURLToPath(import.meta.url));

const WEIGHTS: Record<string, number> = { Regular: 400, Medium: 500, "Semi Bold": 600, Bold: 700 };

function visible(n: DesignNode): boolean {
  return n.visible !== false && n.opacity !== 0;
}

export function solid(paints: DesignNode["fills"]): string | undefined {
  const p = paints?.find((f) => f.type === "solid" && f.visible !== false && f.color);
  return p?.color ? normColor(p.color) : undefined;
}

export function textSpec(n: DesignNode): TextSpec {
  const size = n.fontSize ?? 0;
  const pct = parseFloat(n.letterSpacing ?? "0") || 0;
  return {
    family: n.fontFamily ?? "",
    size,
    weight: WEIGHTS[n.fontStyle ?? "Regular"] ?? 400,
    lh: parseFloat(n.lineHeight ?? "0") || size,
    color: solid(n.fills) ?? "transparent",
    letterSpacing: Math.round(((size * pct) / 100) * 100) / 100,
  };
}

/** First visible node in depth-first order that matches. */
function find(n: DesignNode, pred: (n: DesignNode) => boolean, self = false): DesignNode | undefined {
  if (self && pred(n)) return n;
  for (const c of n.children ?? []) {
    if (!visible(c)) continue;
    const hit = find(c, pred, true);
    if (hit) return hit;
  }
  return undefined;
}

function border(n: DesignNode): BorderSpec | null {
  const color = solid(n.strokes);
  if (!color || !n.strokeWeight || n.type === "TEXT") return null;
  const w = n.strokeWeight;
  let widths: [number, number, number, number] = [w, w, w, w];
  if (Array.isArray(n.strokeSides) && n.strokeSides.length === 4) {
    const s = n.strokeSides as unknown as number[];
    widths = [s[0]!, s[1]!, s[2]!, s[3]!];
    if (widths.every((x) => x === 0)) return null;
  }
  return { color, widths };
}

export function spec(n: DesignNode, frame?: DesignNode): Spec {
  const out: Spec = { node: `${n.id} ${n.name}` };
  if (frame?.absoluteBounds && n.absoluteBounds) {
    out.box = {
      x: n.absoluteBounds.x - frame.absoluteBounds.x,
      y: n.absoluteBounds.y - frame.absoluteBounds.y,
      w: n.absoluteBounds.width,
      h: n.absoluteBounds.height,
    };
  }
  if (n.width !== undefined) out.w = n.width;
  if (n.sizing?.horizontal === "hug") out.hugW = true;
  if (n.height !== undefined) out.h = n.height;
  if (n.layout && n.layout.mode !== "none") {
    out.pad = n.layout.padding;
    // A drawn text caret marks focus; it is not a layout child in the app.
    const shown = (n.children ?? []).filter((c) => visible(c) && c.name !== "Caret").length;
    if (shown > 1) out.gap = n.layout.gap;
  }
  if (n.type !== "TEXT") {
    out.radius = n.cornerRadius ?? 0;
    out.bg = solid(n.fills) ?? "transparent";
    out.border = border(n);
    out.shadow = (n.effects ?? []).some((e) => e.type === "dropShadow" && e.visible !== false);
  }
  const t = n.type === "TEXT" ? n : find(n, (c) => c.type === "TEXT" && !!c.characters?.trim());
  if (t) out.text = textSpec(t);
  const icon = find(n, (c) => (c.mainComponentName ?? "").startsWith("Icon/") || (c.type === "COMPONENT" && c.name.startsWith("Icon/")));
  if (icon) {
    const stroke = find(icon, (c) => !!solid(c.strokes) || !!solid(c.fills));
    const color = stroke ? (solid(stroke.strokes) ?? solid(stroke.fills)) : undefined;
    if (color) out.icon = { size: icon.width ?? 16, color };
  }
  return out;
}

export function index(root: DesignNode): Map<number, DesignNode> {
  const m = new Map<number, DesignNode>();
  (function walk(n: DesignNode) {
    m.set(n.id, n);
    n.children?.forEach(walk);
  })(root);
  return m;
}

// ---- Frames: design node name → data-slot name (first match in DFS order) ----

const FRAMES: Record<string, string> = {
  "Program editor": "program-editor",
  "Program editor · Mobile": "program-editor-mobile",
  "Program Trainee View Mode": "program-trainee",
  "Program Trainee View Mode · Mobile": "program-trainee-mobile",
  "Program View and Copy Mode": "program-view-copy",
  "Program View and Copy Mode · Mobile": "program-view-copy-mobile",
  "Status picker — states": "status-picker-states",
  "Exercise — no exercise chosen": "exercise-empty",
  "Dialog · Choose exercise": "dialog-choose-exercise",
  "Dialog · Exercise details": "dialog-exercise-details",
  "Dialog · Create exercise": "dialog-create-exercise",
  "Dialog · New program": "dialog-new-program",
  "Dialog · New program — Units open": "dialog-new-program-units-open",
  "Dialog · New program — Day labels open": "dialog-new-program-day-labels-open",
  "Program list": "program-list",
  "Program list · Mobile": "program-list-mobile",
};

const SLOTS: [RegExp, string][] = [
  [/^Top bar$/, "top-bar"],
  [/^Main$/, "main"],
  [/^Program header$/, "program-header"],
  [/^Page header$/, "page-header"],
  [/^Toolbar$/, "toolbar"],
  [/^Filter$/, "filter"],
  [/^Search field$/, "search-field"],
  [/^Table$/, "data-table"],
  [/^Row · /, "data-table-row"],
  [/^1RM$/, "one-rep-max-panel"],
  [/^(1RM pill|Lift)$/, "one-rep-max-pill"],
  [/^Week 1$/, "week-card"],
  [/^Week header$/, "week-header"],
  [/^Day 1$/, "day-card"],
  [/^Day header$/, "day-header"],
  [/^Block · /, "block"],
  [/^Block header$/, "block-header"],
  [/^Exercise · /, "exercise-card"],
  [/^Exercise header$/, "exercise-header"],
  [/^Set table header$/, "set-table-header"],
  [/^Set row$/, "set-row"],
  [/^Failure reason$/, "failure-reason"],
  [/^Coach notes/, "coach-notes"],
  [/^Block footer$/, "block-footer"],
  [/^Day footer$/, "day-footer"],
  [/^Status menu \(open\)$/, "status-menu"],
  [/^Columns menu \(open\)$/, "columns-menu"],
  [/^Exercise option$/, "exercise-option"],
];

// Dialog parts are the frame's direct children with these names.
const DIALOG_PARTS: Record<string, string> = { Header: "dialog-header", Body: "dialog-body", Footer: "dialog-footer" };

function frameSlots(frame: DesignNode): Record<string, Spec> {
  const slots: Record<string, Spec> = {};
  const isDialog = frame.name.startsWith("Dialog · ");
  if (isDialog) {
    slots.dialog = spec(frame, frame);
    for (const c of frame.children ?? []) {
      const slot = DIALOG_PARTS[c.name];
      if (slot && visible(c)) slots[slot] = spec(c, frame);
    }
  }
  (function walk(n: DesignNode) {
    for (const c of n.children ?? []) {
      if (!visible(c)) continue;
      // A set-table column is also named "1RM": only the panel (a vertical frame) is the 1RM slot.
      const hit = SLOTS.find(([re, slot]) => re.test(c.name) && (slot !== "one-rep-max-panel" || c.layout?.mode === "vertical"));
      if (hit && !slots[hit[1]]) slots[hit[1]] = spec(c, frame);
      walk(c);
    }
  })(frame);
  return slots;
}

// ---- Components: gallery key → design node (by id on "00 · Design System" or "Programs") ----

const DS_COMPONENTS: Record<string, number> = {
  "button.primary": 69,
  "button.secondary": 73,
  "button.ghost": 77,
  "button.danger": 81,
  "icon-button.default": 86,
  "icon-button.danger": 90,
  "badge.completed": 93,
  "badge.pending": 97,
  "badge.missed": 100,
  "badge.attempted": 959,
  "cell-input.default": 104,
  "cell-input.empty": 106,
  "cell-input.focus": 108,
  "cell-input.error": 110,
  "cell-input.read-only": 3289,
  "menu-item.default": 1752,
  "menu-item.hover": 1759,
  "status-menu": 1767,
  "checkbox.checked": 1992,
  "checkbox.unchecked": 1995,
  "toggle.on": 1997,
  "toggle.off": 1999,
  "text-field.default": 2391,
  "text-field.focus": 2396,
  "select-field.default": 2400,
  "select-field.open": 3296,
  "search-field.default": 2406,
  "search-field.focus": 2412,
  "chip.unselected": 2419,
  "chip.selected": 2422,
};

/** Child parts measured inside a component: key suffix → child name path. */
const PARTS: Record<string, Record<string, string[]>> = {
  "text-field.default": { label: ["Label"], control: ["Input"] },
  "text-field.focus": { label: ["Label"], control: ["Input"] },
  "select-field.default": { label: ["Label"], control: ["Select"] },
  "select-field.open": { label: ["Label"], control: ["Select"] },
  "status-menu": { heading: ["Header"], item: ["Completed"] },
};

const SCREEN_COMPONENTS: Record<string, number> = {
  filter: 3448,
  "filter.segment-selected": 3449,
  "filter.segment": 3452,
  "data-table": 3462,
  "data-table.header": 3463,
  "data-table.row": 3494,
  "dialog.new-program": 3302,
  "dialog.new-program.header": 3303,
  "dialog.new-program.body": 3307,
  "dialog.new-program.footer": 3310,
};

function child(n: DesignNode, path: string[]): DesignNode | undefined {
  let cur: DesignNode | undefined = n;
  for (const name of path) cur = cur?.children?.find((c) => c.name === name && visible(c));
  return cur;
}

function main() {
  const [programsPath, dsPath] = process.argv.slice(2);
  if (!programsPath || !dsPath) {
    console.error("usage: extract-targets.ts <programs-page.json> <design-system-page.json>");
    process.exit(2);
  }
  const programs = JSON.parse(readFileSync(programsPath, "utf8")) as DesignNode;
  const ds = JSON.parse(readFileSync(dsPath, "utf8")) as DesignNode;
  const pIdx = index(programs);
  const dIdx = index(ds);

  const targets: Targets = { frames: {}, components: {} };
  for (const frame of programs.children ?? []) {
    const name = FRAMES[frame.name];
    if (!name) continue;
    const mobile = (frame.width ?? 0) <= 400;
    targets.frames[name] = { viewport: mobile ? [390, 844] : [1440, 900], slots: frameSlots(frame) };
  }

  const comp = (key: string, n: DesignNode | undefined) => {
    if (!n) throw new Error(`design node for ${key} not found`);
    targets.components[key] = spec(n);
    for (const [part, path] of Object.entries(PARTS[key] ?? {})) {
      const c = child(n, path);
      if (!c) throw new Error(`part ${part} of ${key} not found`);
      targets.components[`${key}/${part}`] = spec(c);
    }
  };
  for (const [key, id] of Object.entries(DS_COMPONENTS)) comp(key, dIdx.get(id));
  for (const [key, id] of Object.entries(SCREEN_COMPONENTS)) comp(key, pIdx.get(id));

  // Day-type pill, from the Day header component.
  const dayHeader = dIdx.get(313);
  comp("day-type-pill", dayHeader && find(dayHeader, (c) => c.name === "Type"));

  const out = join(here, "targets.json");
  writeFileSync(out, JSON.stringify(targets, null, 2) + "\n");
  console.log(`wrote ${out}: ${Object.keys(targets.frames).length} frames, ${Object.keys(targets.components).length} components`);
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main();
