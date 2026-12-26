// Puts the app in the state each 008 design frame shows (feature 008, T004). A scene opens a fresh
// page and does what a person would do. Loading frames hold the response back.
import { connect, createServer } from "node:net";
import type { Browser, BrowserContext, Page, Route } from "playwright-core";
import type { Step } from "./capture";
import { mailedToken } from "./seed";
import { COACH008, passSecondStep, PASSWORD008, PHONE008 } from "./seed008";

export interface Scene008 {
  frame: string;
  /** "coach" is signed in; "anonymous" is a new context without cookies. */
  who: "coach" | "anonymous";
  steps: Step[];
  /** A dialog frame is drawn as the dialog alone: its slots are found in, and measured from, this. */
  dialog?: string;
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
  // Below 768 px the first blocks in the page are in the hidden rail.
  await page.locator('[data-slot="skeleton"]').filter({ visible: true }).first().waitFor();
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
    // The coach has a second step, which comes before the new password (FR-067).
    await open(page, `/reset-password?token=${token}`, "Finish signing in");
    await passSecondStep(page.request);
    await open(page, "/reset-password", "Recovery link verified");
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
  // The seeded program has no blocks yet: "Add lift" opens the same picker.
  await page.getByRole("button", { name: "Add lift" }).click();
  await page.locator('[data-slot="dialog-content"] [data-slot="skeleton"]').first().waitFor();
  await settle(page);
});

const exerciseDetails = dialogOfProgram(async (page) => {
  // The seeded program has no blocks yet: "Add lift" opens the same picker.
  await page.getByRole("button", { name: "Add lift" }).click();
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
    { ...one("loading-dialog-choose", "coach", chooseExercise), dialog: '[data-slot="dialog-content"]' },
    // Over the picker, so told apart by what it holds.
    { ...one("loading-dialog-details", "coach", exerciseDetails), dialog: '[data-slot="dialog-content"]:has([data-slot="images"])' },
    // Last: setting the password signs the coach's other browser out.
    one("reset-success", "anonymous", resetDone),
  ];
}

/**
 * Sets up a passkey, logs out and logs in with it, using Chromium's virtual authenticator. Browsers
 * allow passkeys only on HTTPS or localhost, so this opens localhost, forwarded to the web server.
 */
export async function passkeyCheck(browser: Browser, base: string) {
  const target = new URL(base);
  const forwarder = createServer((from) => {
    const to = connect(Number(target.port), target.hostname);
    from.pipe(to).pipe(from);
    from.on("error", () => to.destroy());
    to.on("error", () => from.destroy());
  });
  await new Promise<void>((resolve, reject) => forwarder.once("error", reject).listen(5173, "localhost", resolve));
  const context = await browser.newContext({ baseURL: "http://localhost:5173" });
  try {
    const page = await context.newPage();
    page.setDefaultTimeout(15_000);
    const cdp = await context.newCDPSession(page);
    await cdp.send("WebAuthn.enable");
    await cdp.send("WebAuthn.addVirtualAuthenticator", {
      options: {
        protocol: "ctap2",
        transport: "internal",
        hasResidentKey: true,
        hasUserVerification: true,
        isUserVerified: true,
        automaticPresenceSimulation: true,
      },
    });
    const email = "passkey008@example.com";
    await page.request.post("/api/auth/register", { data: { email, password: PASSWORD008 } });
    const token = await mailedToken(email, "/confirm-email");
    await page.request.post("/api/auth/confirm", { data: { token } });

    await page.goto("/account/security");
    await page.getByRole("button", { name: "Add key" }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Current password").fill(PASSWORD008);
    await dialog.getByRole("button", { name: "Continue" }).click();
    await dialog.getByRole("button", { name: "Use security key or passkey" }).click();
    await page.getByRole("button", { name: "I saved them" }).click();
    await page.getByRole("button", { name: "Log out" }).filter({ visible: true }).click();

    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD008);
    await page.getByRole("button", { name: "Log in" }).click();
    await page.getByRole("button", { name: "Use security key or passkey" }).click();
    await page.waitForURL("**/programs");
  } finally {
    await context.close();
    forwarder.close();
  }
}

/** The coach signed in afresh, second step included, on Security. */
async function securityOf(page: Page) {
  await page.request.post("/api/auth/login", { data: { email: COACH008, password: PASSWORD008 } });
  await passSecondStep(page.request);
  await open(page, "/account/security", "Sign-in methods");
}

const dialogOfSecurity = (name: string, then?: (page: Page) => Promise<void>) => async (page: Page) => {
  await securityOf(page);
  await page.getByRole("button", { name }).first().click();
  await page.getByRole("dialog").waitFor();
  await then?.(page);
  await settle(page);
};

/** Dialogs with neither a frame nor a capture, opened for the audit of widths, keyboard and touch. */
export const audited008: { name: string; act: Step["act"] }[] = [
  { name: "change-password", act: dialogOfSecurity("Change password") },
  { name: "change-email", act: dialogOfSecurity("Change email") },
  { name: "change-phone", act: dialogOfSecurity("Change phone") },
  { name: "link-google", act: dialogOfSecurity("Link Google") },
];

/** Surfaces the design does not draw (spec, Design Reference): screenshots for review by eye. */
export const undrawn008: { name: string; who: Scene008["who"]; act: Step["act"] }[] = [
  { name: "login", who: "anonymous", act: (p) => open(p, "/login", "Forgot password?") },
  { name: "signup", who: "anonymous", act: (p) => open(p, "/signup", "Continue with Google") },
  {
    name: "second-step",
    who: "anonymous",
    act: async (p) => {
      await p.request.post("/api/auth/login", { data: { email: COACH008, password: PASSWORD008 } });
      await open(p, "/second-step", "Lost all your methods?");
    },
  },
  {
    name: "set-up-app",
    who: "anonymous",
    act: async (p) => {
      // A second app, so that the coach's own method is left as it is.
      await dialogOfSecurity("Manage")(p);
      await p.getByRole("button", { name: "Add another" }).click();
      await p.getByLabel("Current password").fill(PASSWORD008);
      await p.getByRole("button", { name: "Continue" }).click();
      await p.getByRole("img", { name: /QR code/ }).waitFor();
      await settle(p);
    },
  },
  { name: "manage-method", who: "anonymous", act: dialogOfSecurity("Manage") },
  { name: "delete-account", who: "anonymous", act: dialogOfSecurity("Delete account") },
  { name: "recovery-codes", who: "anonymous", act: dialogOfSecurity("View codes") },
  {
    name: "save-codes",
    who: "anonymous",
    // Last of the coach's: new codes replace the old ones.
    act: dialogOfSecurity("View codes", async (p) => {
      await p.getByLabel("Current password").fill(PASSWORD008);
      await p.getByRole("button", { name: "Create new codes" }).click();
      await p.getByRole("button", { name: "I saved them" }).waitFor();
    }),
  },
  { name: "two-factor-removal", who: "anonymous", act: (p) => open(p, "/two-factor-removal?token=used", "This link has expired") },
  { name: "forgot-password", who: "anonymous", act: (p) => open(p, "/forgot-password", "Reset your password") },
  {
    name: "check-email",
    who: "anonymous",
    act: async (p) => {
      await open(p, "/signup", "Continue with Google");
      // An address for each width: a second signup of one within a minute is told to wait.
      await p.getByLabel("Email").fill(`new-person-${p.viewportSize()!.width}@example.com`);
      await p.getByLabel("Password", { exact: true }).fill(PASSWORD008);
      await p.getByRole("button", { name: /sign up|create/i }).click();
      await p.getByText("Check your email").waitFor();
    },
  },
];
