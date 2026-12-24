// Builds targets.008.json from figcraft `get_node` dumps of the design file (feature 008).
//
//   pnpm --filter @pwr-bldr/web exec tsx tests/visual/extract-targets008.ts \
//     <account-dashboard.json> <account-security.json> <password-reset.json> <loading-states.json>
//
// The pages are "Account · Dashboard" (node 9101), "Account · Security" (9102),
// "Account · Password reset" (9103) and "Loading states" (10866), depth 14. Billing, the workspace
// switcher and the Hub link are left out (spec, Design Reference).
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import type { Box, DesignNode, Spec, Targets, TextTarget } from "./design";
import { here, spec, textSpec } from "./extract-targets";

const FRAMES: Record<string, string> = {
  "Account · Profile settings": "profile",
  "Account · Profile settings · Mobile": "profile-mobile",
  "Account · Security": "security",
  "Account · Security · Mobile": "security-mobile",
  "Password reset · From email link": "reset-email",
  "Password reset · From email link · Mobil": "reset-email-mobile",
  "Password reset · From email link · Mobile": "reset-email-mobile",
  "Password reset · From SMS code": "reset-sms",
  "Password reset · From SMS code · Mobile": "reset-sms-mobile",
  "Password reset · Success": "reset-success",
  "Password reset · Link expired": "reset-expired",
  "Loading · Session check": "loading-session",
  "Loading · Session check · Mobile": "loading-session-mobile",
  "Loading · Program list": "loading-program-list",
  "Loading · Program list · Mobile": "loading-program-list-mobile",
  "Loading · Program": "loading-program",
  "Loading · Program · Mobile": "loading-program-mobile",
  "Loading · Trainee list": "loading-trainee-list",
  "Loading · Trainee list · Mobile": "loading-trainee-list-mobile",
  "Loading · Profile settings": "loading-profile",
  "Loading · Profile settings · Mobile": "loading-profile-mobile",
  "Loading · Security": "loading-security",
  "Loading · Security · Mobile": "loading-security-mobile",
  "Loading · Dialog · Choose exercise": "loading-dialog-choose",
  "Loading · Dialog · Exercise details": "loading-dialog-details",
};

/** Design node name → data-slot. The first visible match in depth-first order wins. */
const SLOTS: [RegExp, string][] = [
  [/^Top bar$/, "mobile-top-bar"],
  [/^Account tabs$/, "account-tabs"],
  [/^(Account sidenav|Sidenav)$/, "sidenav"],
  [/^Back to app$/, "back-link"],
  [/^Session bar$/, "session-bar"],
  [/^Main$/, "main"],
  [/^Page header$/, "page-header"],
  [/^Card · Public profile$/, "card-profile"],
  [/^Card · Coaching$/, "card-coaching"],
  [/^Footer$/, "form-footer"],
  [/^Card · Sign-in methods$/, "card-sign-in"],
  [/^Card · Contact details$/, "card-contact"],
  [/^Card · Two-factor$/, "card-two-factor"],
  [/^Card · Danger zone$/, "card-danger"],
  [/^Auth card$/, "auth-card"],
  [/^Titles$/, "auth-titles"],
  [/^Notice$/, "auth-notice"],
  [/^Code$/, "code-field"],
  [/^New password$/, "new-password"],
  [/^Confirm password$/, "confirm-password"],
  [/^Actions$/, "auth-actions"],
  [/^Footnote$/, "footnote"],
  [/^Toolbar$/, "toolbar"],
  [/^List$/, "dialog-list"],
  [/^Images$/, "images"],
];

/** Slots whose texts are compared one by one. */
const TEXT_SLOTS = [
  "mobile-top-bar", "account-tabs", "page-header", "card-profile", "card-coaching", "form-footer",
  "card-sign-in", "card-contact", "card-two-factor", "card-danger", "auth-card", "footnote",
];

/** Drawn but not built (spec, Design Reference): left out of the targets. */
const SKIP = /^Billing$/;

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
      if (!visible(c) || SKIP.test(c.name) || c.name === "Caret") continue;
      if (c.type === "TEXT" && c.characters?.trim()) out.push({ text: c.characters.trim(), ...textSpec(c), box: inside(c, slot) });
      walk(c);
    }
  })(slot);
  return out;
}

function frameTargets(frame: DesignNode) {
  const slots: Record<string, Spec> = {};
  const nodes: Record<string, DesignNode> = {};
  let blocks = 0;
  const loading = frame.name.startsWith("Loading");
  (function walk(n: DesignNode) {
    for (const c of n.children ?? []) {
      if (!visible(c) || SKIP.test(c.name)) continue;
      // Every skeleton block is a slot of its own, numbered in drawn order.
      if (loading && c.name === "Skeleton") {
        slots[`skeleton-${blocks++}`] = spec(c, frame);
        continue;
      }
      const hit = SLOTS.find(([re]) => re.test(c.name));
      // Page headers have "Titles" too; only the auth card's is a slot. A dialog's footer is its own.
      let slot = hit?.[1];
      if (slot === "auth-titles" && !nodes["auth-card"]) slot = undefined;
      if (slot === "form-footer" && frame.name.startsWith("Loading · Dialog")) slot = "dialog-footer";
      if (slot && !slots[slot]) {
        slots[slot] = spec(c, frame);
        nodes[slot] = c;
      }
      walk(c);
    }
  })(frame);
  // The loading dialogs are the frame itself.
  if (frame.name.startsWith("Loading · Dialog")) slots.dialog = spec(frame, frame);
  const texts: Record<string, TextTarget[]> = {};
  for (const slot of TEXT_SLOTS) {
    const node = nodes[slot];
    // The auth card holds the footnote's siblings; its texts are compared once, per card.
    if (!node || (loading && slot !== "page-header")) continue;
    texts[slot] = textsOf(node);
    if (slot === "mobile-top-bar") for (const t of texts[slot]!) delete t.box;
  }
  return { slots, texts };
}

function main() {
  const paths = process.argv.slice(2);
  if (paths.length !== 4) {
    console.error("usage: extract-targets008.ts <dashboard.json> <security.json> <reset.json> <loading.json>");
    process.exit(2);
  }
  const targets: Targets = { frames: {}, components: {} };
  for (const path of paths) {
    const page = JSON.parse(readFileSync(path, "utf8")) as DesignNode;
    for (const frame of page.children ?? []) {
      const name = FRAMES[frame.name];
      if (!name) continue;
      const width = frame.width ?? 0;
      const viewport: [number, number] = width <= 400 ? [390, 844] : [1440, 900];
      targets.frames[name] = { viewport, ...frameTargets(frame) };
    }
  }
  const missing = [...new Set(Object.values(FRAMES))].filter((f) => !targets.frames[f]);
  if (missing.length) throw new Error(`frames not found in the dumps: ${missing.join(", ")}`);
  const out = join(here, "targets.008.json");
  writeFileSync(out, JSON.stringify(targets, null, 2) + "\n");
  console.log(`wrote ${out}: ${Object.keys(targets.frames).length} frames`);
}

main();
