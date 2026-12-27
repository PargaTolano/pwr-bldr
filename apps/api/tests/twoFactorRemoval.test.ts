import request from "supertest";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as mailer from "../src/lib/mail/mailer";
import { limits } from "../src/lib/security/limits";
import { recoverySettled } from "../src/modules/users/service";
import { fakeGoogle, google, googleAccount } from "./google";
import { app, close, inbox, loggedIn, mailedToken, PASSWORD, prisma, reset } from "./helpers";
import { addApp, passApp, type Browser } from "./twoFactorSetup";

beforeEach(reset);
afterEach(() => vi.restoreAllMocks());
afterAll(close);

const EMAIL = "a@example.com";
const CONFIRM = "/two-factor-removal";
const CANCEL = "/two-factor-removal/cancel";
const DAY = 24 * 60 * 60_000;
const MAIL = process.env.MAIL_URL ?? "http://mail:8025";

async function protectedAccount() {
  const owner = await loggedIn();
  const method = await addApp(owner);
  return { owner, method };
}

async function half() {
  const agent = request.agent(app);
  const res = await agent.post("/api/auth/login").send({ email: EMAIL, password: PASSWORD }).expect(200);
  return { agent, body: res.body };
}

const clearInbox = () => fetch(`${MAIL}/api/v1/messages`, { method: "DELETE" });

async function ask(agent: Browser) {
  limits.reset();
  await clearInbox();
  await agent.post("/api/auth/second-step/removal").send({}).expect(202);
  return mailedToken(EMAIL, CONFIRM);
}

const confirm = (token: string) => request(app).post("/api/auth/two-factor-removal/confirm").send({ token });
const cancel = (token: string) => request(app).post("/api/auth/two-factor-removal/cancel").send({ token });

/** Asks and confirms: the wait is running. Returns the date and the cancel link's token. */
async function waiting() {
  const { agent } = await half();
  const token = await ask(agent);
  await clearInbox();
  const res = await confirm(token).expect(200);
  return { agent, removeAt: res.body.removeAt as string, cancelToken: await mailedToken(EMAIL, CANCEL) };
}

/** The 7 days go by. */
const later = () => prisma.twoFactorRemoval.updateMany({ data: { removeAt: new Date(Date.now() - 1000) } });

const removedMails = async () => (await inbox(EMAIL)).filter((m) => m.includes("Two-factor authentication was removed"));

describe("asking to remove two-factor (FR-079)", () => {
  it("only works after a right first step", async () => {
    await protectedAccount();
    await request(app).post("/api/auth/second-step/removal").send({}).expect(401);
  });

  it("starts a 7-day wait from a link that works once", async () => {
    await protectedAccount();
    const { agent } = await half();
    const token = await ask(agent);
    await clearInbox();
    const { body } = await confirm(token).expect(200);
    const left = Date.parse(body.removeAt) - Date.now();
    expect(left).toBeGreaterThan(7 * DAY - 60_000);
    expect(left).toBeLessThanOrEqual(7 * DAY);
    const [mail] = await inbox(EMAIL);
    expect(mail).toContain(body.removeAt.slice(0, 10));
    expect(mail).toContain(CANCEL);
    expect((await confirm(token).expect(400)).body.code).toBe("link_expired");
    // Still protected during the wait.
    const again = await half();
    expect(again.body.secondStep).toBeDefined();
    await again.agent.get("/api/auth/me").expect(401);
  });

  it("refuses a link older than 1 hour or of a deleted account", async () => {
    await protectedAccount();
    const { agent } = await half();
    const old = await ask(agent);
    await prisma.twoFactorRemoval.updateMany({ data: { confirmExpiresAt: new Date(Date.now() - 1000) } });
    await confirm(old).expect(400);
    const fresh = await ask(agent);
    await prisma.user.update({ where: { email: EMAIL }, data: { deletedAt: new Date() } });
    await confirm(fresh).expect(400);
  });

  it("does not start the wait when its email cannot be sent, and the link still works", async () => {
    await protectedAccount();
    const { agent } = await half();
    const token = await ask(agent);
    const send = vi.spyOn(mailer, "sendMail").mockRejectedValueOnce(new Error("SMTP is down"));
    await confirm(token).expect(500);
    expect(send).toHaveBeenCalledTimes(1);
    expect(await prisma.twoFactorRemoval.count({ where: { confirmedAt: { not: null } } })).toBe(0);
    await clearInbox();
    await confirm(token).expect(200);
    await cancel(await mailedToken(EMAIL, CANCEL)).expect(204);
  });

  it("keeps the date when asked again", async () => {
    await protectedAccount();
    const { agent, removeAt, cancelToken } = await waiting();
    const res = await confirm(await ask(agent)).expect(200);
    expect(res.body.removeAt).toBe(removeAt);
    await cancel(cancelToken).expect(204);
  });
});

describe("cancelling (FR-080)", () => {
  it("works from the email, once", async () => {
    await protectedAccount();
    const { cancelToken } = await waiting();
    await cancel(cancelToken).expect(204);
    await cancel(cancelToken).expect(400);
    await later();
    expect((await half()).body.secondStep).toBeDefined();
  });

  it("works from Security, which shows the date", async () => {
    const { method } = await protectedAccount();
    const { removeAt } = await waiting();
    const { agent } = await half();
    await passApp(agent, method);
    expect((await agent.get("/api/account/security").expect(200)).body.twoFactor.removalAt).toBe(removeAt);
    await agent.delete("/api/account/two-factor-removal").send({}).expect(204);
    expect((await agent.get("/api/account/security").expect(200)).body.twoFactor.removalAt).toBeNull();
    await later();
    expect((await half()).body.secondStep).toBeDefined();
  });
});

describe("after the date (FR-081)", () => {
  it("removes it at login with the password and says so", async () => {
    await protectedAccount();
    const { cancelToken } = await waiting();
    await later();
    await cancel(cancelToken).expect(400);
    await clearInbox();
    const { agent, body } = await half();
    expect(body.user.email).toBe(EMAIL);
    await agent.get("/api/auth/me").expect(200);
    expect((await agent.get("/api/account/security").expect(200)).body.twoFactor).toMatchObject({ totp: [], removalAt: null });
    expect(await removedMails()).toHaveLength(1);
  });

  it("removes it at the second step", async () => {
    await protectedAccount();
    const { agent } = await waiting();
    await later();
    expect((await agent.get("/api/auth/second-step").expect(200)).body.methods).toEqual([]);
    await agent.get("/api/auth/me").expect(200);
  });

  it("removes it when a recovery link is used", async () => {
    await protectedAccount();
    await waiting();
    await later();
    limits.reset();
    await clearInbox();
    await request(app).post("/api/auth/recovery").send({ to: EMAIL, channel: "email" }).expect(202);
    await recoverySettled();
    const agent = request.agent(app);
    const res = await agent.post("/api/auth/recovery/open").send({ token: await mailedToken(EMAIL, "/reset-password") }).expect(200);
    expect(res.body.secondStep).toBeUndefined();
    await agent.post("/api/auth/recovery/password").send({ password: "a-brand-new-password-1" }).expect(200);
  });

  it("removes it at a Google sign-in", async () => {
    fakeGoogle();
    const { owner } = await protectedAccount();
    const account = googleAccount(EMAIL);
    await google(owner, account, { purpose: "link", returnTo: "/account/security" });
    await waiting();
    await later();
    const agent = request.agent(app);
    const res = await google(agent, account);
    expect(res.headers.location).toBe("/login");
    await agent.get("/api/auth/me").expect(200);
  });
});
