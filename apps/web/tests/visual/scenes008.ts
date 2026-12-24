// Puts the app in the state each 008 design frame shows (feature 008, T004). A scene opens a fresh
// page and does what a person would do. Loading frames hold the response back.
import type { BrowserContext, Page, Route } from "playwright-core";
import type { Step } from "./capture";
import { mailedToken } from "./seed";
import { COACH008, PASSWORD008, PHONE008 } from "./seed008";

export interface Scene008 {
  frame: string;
  /** "coach" is signed in; "anonymous" is a new context without cookies. */
  who: "coach" | "anonymous";
  steps: Step[];
}

const settle = (page: Page) => page.waitForTimeout(500);
const fonts = (page: Page) => page.evaluate("document.fonts.ready");

/** Never answers, so the screen stays loading. */
const hold = (page: Page, url: RegExp) => page.route(url, (_route: Route) => new Promise<void>(() => {}));

async function open(page: Page, path: string, ready: string) {
  await page.goto(path);
  await page.getByText(ready, { exact: false }).filter({ visible: true }).first().waitFor();
  await fonts(page);
  await settle(page);
}

/** A loading screen is ready once its skeleton shows. */
async function loading(page: Page, path: string, held: RegExp) {
  await hold(page, held);
  await page.goto(path);
  await page.locator('[data-slot="skeleton"]').first().waitFor();
  await fonts(page);
  await settle(page);
}

/** One emailed link serves both widths and the success screen: later pages reuse the open recovery. */
let opened: Awaited<ReturnType<BrowserContext["cookies"]>> | undefined;

const resetByEmail = async (page: Page) => {
  // The time left shows as drawn ("expires in 54 min"), whenever the run happens.
  await page.route(/\/api\/auth\/recovery(\/open)?$/, async (route) => {
    if (route.request().method() === "POST" && !route.request().url().endsWith("/open")) return route.fallback();
    const response = await route.fetch();
    const body = (await response.json()) as Record<string, unknown>;
    body.expiresAt = new Date("2026-12-20T12:54:00Z").toISOString();
    await route.fulfill({ response, json: body });
  });
  if (opened) {
    await page.context().addCookies(opened);
    await open(page, "/reset-password", "Set a new password");
  } else {
    await page.request.post("/api/auth/recovery", { data: { to: COACH008, channel: "email" } });
    const token = await mailedToken(COACH008, "/reset-password");
    await open(page, `/reset-password?token=${token}`, "Recovery link verified");
    opened = await page.context().cookies();
  }
  // As drawn: both fields filled, the first one focused.
  await page.getByLabel("Confirm new password").fill(PASSWORD008);
  await page.getByLabel("New password", { exact: true }).fill(PASSWORD008);
  await settle(page);
};

const resetByText = async (page: Page) => {
  // The screen only needs the answer: a real text for each width would meet the limit of one a minute.
  await page.route(/\/api\/auth\/recovery$/, (route) =>
    route.fulfill({ status: 202, json: { resendAt: new Date(Date.now() + 60_000).toISOString() } }),
  );
  await open(page, "/forgot-password", "Reset your password");
  await page.getByLabel("Email or phone number").fill(PHONE008);
  await page.getByRole("button", { name: /send/i }).click();
  await page.getByText("Verification code").waitFor();
  await page.getByLabel("Verification code").fill("418");
  // 18 seconds later, as drawn ("Resend code in 0:42").
  await page.clock.setFixedTime(new Date("2026-12-20T12:00:18Z"));
  await page.waitForTimeout(1200);
  await fonts(page);
};

const resetExpired = async (page: Page) => {
  await open(page, "/reset-password?token=used", "This link has expired");
  await page.getByLabel("Email or phone number").fill(COACH008);
  await page.getByLabel("Email or phone number").blur();
  await settle(page);
};

const resetDone = async (page: Page) => {
  await resetByEmail(page);
  await page.getByRole("button", { name: "Update password" }).click();
  await page.getByText("Password updated").waitFor();
  await settle(page);
};

const dialogOfProgram = (ready: (page: Page) => Promise<void>) => async (page: Page) => {
  await open(page, "/programs", "Strength");
  await page.getByRole("link", { name: "Strength" }).first().click();
  await page.getByRole("button", { name: "Edit" }).first().click();
  await ready(page);
};

const chooseExercise = dialogOfProgram(async (page) => {
  await hold(page, /\/api\/exercises\?/);
  await page.getByRole("button", { name: /add exercise/i }).first().click();
  await page.locator('[data-slot="dialog-content"] [data-slot="skeleton"]').first().waitFor();
  await settle(page);
});

const exerciseDetails = dialogOfProgram(async (page) => {
  await page.getByRole("button", { name: /add exercise/i }).first().click();
  const info = page.getByRole("button", { name: /^Details of/ }).first();
  await info.waitFor();
  await hold(page, /\/api\/exercises\/[^?]+$/);
  await info.click();
  await page.locator('[data-slot="dialog-content"] [data-slot="skeleton"]').first().waitFor();
  await settle(page);
});

export function scenes008(): Scene008[] {
  const both = (frame: string, who: Scene008["who"], act: Step["act"]): Scene008[] =>
    [frame, `${frame}-mobile`].map((name) => ({ frame: name, who, steps: [{ act }] }));
  const one = (frame: string, who: Scene008["who"], act: Step["act"]): Scene008 => ({ frame, who, steps: [{ act }] });
  return [
    ...both("profile", "coach", (p) => open(p, "/account/profile", "Public profile")),
    ...both("security", "coach", (p) => open(p, "/account/security", "Sign-in methods")),
    ...both("reset-email", "anonymous", resetByEmail),
    ...both("reset-sms", "anonymous", resetByText),
    one("reset-expired", "anonymous", resetExpired),
    ...both("loading-session", "coach", (p) => loading(p, "/progress", /\/api\/auth\/me$/)),
    ...both("loading-program-list", "coach", (p) => loading(p, "/programs", /\/api\/programs$/)),
    ...both("loading-program", "coach", async (p) => {
      await p.goto("/programs");
      await p.getByRole("link", { name: "Strength" }).first().waitFor();
      await hold(p, /\/api\/programs\/[^/]+$/);
      await p.getByRole("link", { name: "Strength" }).first().click();
      await p.locator('[data-slot="skeleton"]').first().waitFor();
      await settle(p);
    }),
    ...both("loading-trainee-list", "coach", (p) => loading(p, "/trainees", /\/api\/coaching\/trainees/)),
    ...both("loading-profile", "coach", (p) => loading(p, "/account/profile", /\/api\/account\/profile$/)),
    ...both("loading-security", "coach", (p) => loading(p, "/account/security", /\/api\/account\/security$/)),
    one("loading-dialog-choose", "coach", chooseExercise),
    one("loading-dialog-details", "coach", exerciseDetails),
    // Last: setting the password signs the coach's other browser out.
    one("reset-success", "anonymous", resetDone),
  ];
}

/** Surfaces the design does not draw (spec, Design Reference): screenshots for review by eye. */
export const undrawn008: { name: string; who: Scene008["who"]; act: Step["act"] }[] = [
  { name: "login", who: "anonymous", act: (p) => open(p, "/login", "Forgot password?") },
  { name: "signup", who: "anonymous", act: (p) => open(p, "/signup", "Continue with Google") },
  { name: "forgot-password", who: "anonymous", act: (p) => open(p, "/forgot-password", "Reset your password") },
  {
    name: "check-email",
    who: "anonymous",
    act: async (p) => {
      await open(p, "/signup", "Continue with Google");
      await p.getByLabel("Email").fill("new-person@example.com");
      await p.getByLabel("Password", { exact: true }).fill(PASSWORD008);
      await p.getByRole("button", { name: /sign up|create/i }).click();
      await p.getByText("Check your email").waitFor();
    },
  },
];
