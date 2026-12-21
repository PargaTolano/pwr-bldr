// Puts the app in the state each 007 design frame shows (feature 007, T005, contracts/ui.md
// "Visual check (feature 007)"). A scene opens a fresh page and does what a person would do.
import type { Page } from "playwright-core";
import type { Step } from "./capture";

export interface Scene007 {
  frame: string;
  who: "coach" | "trainee" | "solo";
  steps: Step[];
}

const settle = (page: Page) => page.waitForTimeout(500);

async function open(page: Page, path: string, ready: string) {
  await page.goto(path);
  await page.getByText(ready, { exact: false }).filter({ visible: true }).first().waitFor();
  await page.evaluate("document.fonts.ready");
  await settle(page);
}

const dashboard = (page: Page) => open(page, "/progress", "Estimated 1RM");

/** Hover the "WEEK OF DEC 7" bar (the bar's tooltip, drawn in the dashboard frames). */
const hoverBar = async (page: Page) => {
  const bar = page.getByRole("img", { name: /^WEEK OF DEC 7:/ });
  await bar.scrollIntoViewIfNeeded();
  await bar.hover({ force: true });
  await settle(page);
};

const coachView = async (page: Page) => {
  await open(page, "/trainees", "3 trainees");
  await page.getByRole("link", { name: "@trainee" }).first().click();
  await page.getByText("Estimated 1RM", { exact: false }).first().waitFor();
  await page.evaluate("document.fonts.ready");
  await settle(page);
};

const withTooltip = (act: Step["act"]): Step[] => [
  { act, slots: undefined },
  { act: hoverBar, slots: ["chart-tooltip"] },
];

export function scenes007(): Scene007[] {
  const list = (page: Page) => open(page, "/trainees", "3 trainees");
  return [
    { frame: "trainee-dashboard", who: "trainee", steps: withTooltip(dashboard) },
    { frame: "trainee-dashboard-mobile", who: "trainee", steps: [{ act: dashboard }] },
    { frame: "trainee-list", who: "coach", steps: [{ act: list }] },
    { frame: "trainee-list-mobile", who: "coach", steps: [{ act: list }] },
    { frame: "trainee-list-empty", who: "solo", steps: [
        {
          // A non-coach is sent away from /trainees, so the empty list is shown by answering as a coach with none.
          act: async (p) => {
            await p.route("**/api/coaching/trainees*", (route) =>
              route.fulfill({ json: { isCoach: true, counts: { all: 0, active: 0, pending: 0, inactive: 0 }, trainees: [] } }),
            );
            await open(p, "/trainees", "No trainees yet");
          },
        },
      ] },
    { frame: "coach-view", who: "coach", steps: withTooltip(coachView) },
    { frame: "coach-view-mobile", who: "coach", steps: [{ act: coachView }] },
    { frame: "sidenav-states", who: "coach", steps: [{ act: (p) => open(p, "/programs", "Programs") }] },
    {
      frame: "nav-drawer",
      who: "coach",
      steps: [
        {
          within: '[data-slot="nav-drawer"]',
          slots: ["sidenav", "brand", "nav-links", "session-bar"],
          act: async (page) => {
            await open(page, "/programs", "Programs");
            await page.getByRole("button", { name: "Open navigation" }).click();
            await page.locator('[data-slot="nav-drawer"]').waitFor();
            await settle(page);
          },
        },
        { slots: ["nav-scrim"], act: async () => {} },
      ],
    },
  ];
}

/** Surfaces the frames do not draw, screenshotted for review by eye (FR-052). */
export const undrawn007: { name: string; who: "coach" | "trainee"; act: (page: Page) => Promise<void> }[] = [
  { name: "dashboard-states-daily", who: "trainee", act: async (p) => { await p.goto("/progress?by=day&range=4W"); await p.getByText("Estimated 1RM").waitFor(); await settle(p); } },
  { name: "dashboard-states-monthly", who: "trainee", act: async (p) => { await p.goto("/progress?by=month&range=6M"); await p.getByText("Estimated 1RM").waitFor(); await settle(p); } },
  { name: "dashboard-invalid-window", who: "trainee", act: async (p) => { await p.goto("/progress?from=2026-12-20&to=2026-12-20"); await p.getByText("From must be before To").waitFor(); await settle(p); } },
  { name: "dashboard-empty-window", who: "trainee", act: async (p) => { await p.goto("/progress?from=2026-01-05&to=2026-01-18"); await p.getByText("No sets logged in this window").waitFor(); await settle(p); } },
  { name: "dashboard-loading", who: "trainee", act: async (p) => { await p.route(/\/api\/progress(\/|\?|$)/, () => {}); await p.goto("/progress"); await settle(p); } },
  { name: "dashboard-error", who: "trainee", act: async (p) => { await p.route(/\/api\/progress(\/|\?|$)/, (r) => r.fulfill({ status: 500, json: {} })); await p.goto("/progress"); await settle(p); } },
  { name: "sidenav-on-programs", who: "coach", act: async (p) => { await p.goto("/programs"); await p.getByText("Programs").filter({ visible: true }).first().waitFor(); await settle(p); } },
  { name: "sidenav-on-program", who: "coach", act: async (p) => { await p.goto("/programs"); await p.getByRole("link", { name: "FB X3" }).first().click(); await settle(p); } },
];
