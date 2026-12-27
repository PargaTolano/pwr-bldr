import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { limits } from "../src/lib/security/limits";
import { auth } from "../src/lib/supabase/client";
import { recoverySettled } from "../src/modules/users/service";
import { app, close, createAccount, inbox, logIn, mailedToken, PASSWORD, prisma, reset } from "./helpers";
import { addApp, answer, passApp } from "./twoFactorSetup";

const EMAIL = "a@example.com";
const PHONE = "+15550001234";
const NEW = "a-brand-new-password-1";
const PATH = "/reset-password";

beforeEach(reset);
afterAll(close);

const post = (path: string, body: object, agent = request.agent(app)) => agent.post(`/api/auth${path}`).send(body);

/** Asks for recovery and waits for the work done after the answer. */
async function ask(to: string, channel: "email" | "sms" = "email") {
  const res = await post("/recovery", { to, channel });
  await recoverySettled();
  return res;
}

/** A browser that has opened a fresh link. */
async function opened(email = EMAIL) {
  await ask(email);
  const token = await mailedToken(email, PATH);
  const agent = request.agent(app);
  const res = await post("/recovery/open", { token }, agent).expect(200);
  return { agent, token, body: res.body as { email: string; expiresAt: string; secondStep?: object } };
}

async function withPhone(email = EMAIL, phone = PHONE) {
  const user = await createAccount(email);
  await auth.updateUser(user.id, { phone, phone_confirm: true });
  await prisma.user.update({ where: { id: user.id }, data: { phone } });
  return user;
}

const texts = () => prisma.$queryRawUnsafe<{ otp: string; phone: string }[]>("SELECT otp, phone FROM testing.sms ORDER BY id");
const lastCode = async () => (await texts()).at(-1)!.otp;
const wrong = (code: string) => (code === "000000" ? "111111" : "000000");

describe("asking for recovery", () => {
  it("gives the same answer for every account and writes only to the active one (FR-062)", async () => {
    await createAccount();
    const deleted = await createAccount("deleted@example.com");
    await prisma.user.update({ where: { id: deleted.id }, data: { deletedAt: new Date() } });
    await prisma.user.create({ data: { email: "stuck@example.com", handle: "stuck", passwordHash: "x" } });
    for (const email of [EMAIL, "nobody@example.com", "deleted@example.com", "stuck@example.com"]) {
      const res = await ask(email);
      expect(res.status).toBe(202);
      expect(Object.keys(res.body)).toEqual(["resendAt"]);
      expect((await inbox(email)).length).toBe(email === EMAIL ? 1 : 0);
    }
  });

  it("refuses something that is neither an email nor a phone number", async () => {
    await post("/recovery", { to: "hello", channel: "email" }).expect(400);
  });

  it("limits requests by what was typed (FR-065, FR-069)", async () => {
    await createAccount();
    await ask(EMAIL);
    const res = await ask(EMAIL);
    expect(res.status).toBe(429);
    expect(res.body.retryAfter).toBeGreaterThan(0);
    expect((await ask("nobody@example.com")).status).toBe(202);
    expect((await ask("nobody@example.com")).status).toBe(429);
  });

  it("never shows on the phone a limit reached through the email, nor the other way round", async () => {
    await withPhone();
    await ask(EMAIL);
    expect((await ask(EMAIL)).status).toBe(429);
    // The account counter stops the sending without changing the answer.
    expect((await ask(PHONE, "sms")).status).toBe(202);
    expect(await texts()).toHaveLength(0);
    limits.reset();
    await ask(PHONE, "sms");
    expect((await ask(EMAIL)).status).toBe(202);
  });
});

describe("recovery by email", () => {
  it("opens the link without signing in, then changes the password and signs in (FR-063, FR-068)", async () => {
    await createAccount();
    const other = await logIn();
    const { agent, body } = await opened();
    expect(body.email).toBe(EMAIL);
    const left = Date.parse(body.expiresAt) - Date.now();
    expect(left).toBeGreaterThan(59 * 60_000);
    expect(left).toBeLessThanOrEqual(60 * 60_000);
    await agent.get("/api/auth/me").expect(401);
    // Reloading the page still works.
    expect((await agent.get("/api/auth/recovery").expect(200)).body.email).toBe(EMAIL);

    const res = await post("/recovery/password", { password: NEW }, agent).expect(200);
    expect(res.body.user.email).toBe(EMAIL);
    await agent.get("/api/auth/me").expect(200);
    await other.get("/api/auth/me").expect(401);
    await agent.get("/api/auth/recovery").expect(400);
    await post("/login", { email: EMAIL, password: PASSWORD }).expect(401);
    await post("/login", { email: EMAIL, password: NEW }).expect(200);
    const user = await prisma.user.findUniqueOrThrow({ where: { email: EMAIL } });
    expect(user.hasPassword).toBe(true);
    expect(user.passwordChangedAt).not.toBeNull();
    const mails = await inbox(EMAIL);
    expect(mails).toHaveLength(2);
    expect(mails[0]).not.toContain(NEW);
  });

  it("refuses a link that was used, replaced or is older than 1 hour (FR-064)", async () => {
    const user = await createAccount();
    const { token } = await opened();
    const expired = async (value: string) =>
      expect((await post("/recovery/open", { token: value }).expect(400)).body.code).toBe("link_expired");
    await expired(token);
    await expired("nonsense");

    const fresh = async () => {
      limits.reset();
      await fetch(`${process.env.MAIL_URL ?? "http://mail:8025"}/api/v1/messages`, { method: "DELETE" });
      await ask(EMAIL);
      return mailedToken(EMAIL, PATH);
    };
    const first = await fresh();
    const second = await fresh();
    await expired(first);
    await prisma.$executeRawUnsafe(
      `UPDATE auth.users SET recovery_sent_at = now() - interval '61 minutes' WHERE id = '${user.id}'`,
    );
    await expired(second);
    expect((await request(app).get("/api/auth/recovery").expect(400)).body.code).toBe("link_expired");
  });

  it("applies the password rules", async () => {
    await createAccount();
    const { agent } = await opened();
    const res = await post("/recovery/password", { password: "short" }, agent).expect(400);
    expect(res.body.fieldErrors.password).toBeDefined();
  });

  it("accepts the password the account already has", async () => {
    await createAccount();
    const { agent } = await opened();
    await post("/recovery/password", { password: PASSWORD }, agent).expect(200);
  });

  it("gives a password to a user without one (FR-064)", async () => {
    const user = await createAccount();
    await prisma.user.update({ where: { id: user.id }, data: { hasPassword: false } });
    const { agent } = await opened();
    await post("/recovery/password", { password: NEW }, agent).expect(200);
    expect((await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).hasPassword).toBe(true);
    await post("/login", { email: EMAIL, password: NEW }).expect(200);
  });

  /** An authenticator app on the account, set up through the API. */
  async function withApp() {
    await createAccount();
    return addApp(await logIn());
  }

  it("asks for the second step before storing the password (FR-067)", async () => {
    const method = await withApp();
    const { agent, body } = await opened();
    expect(body.secondStep).toBeDefined();
    const res = await post("/recovery/password", { password: NEW }, agent).expect(401);
    expect(res.body.code).toBe("second_step_required");
    await post("/login", { email: EMAIL, password: PASSWORD }).expect(200);

    await passApp(agent, method);
    // Passing it signs nobody in yet.
    await agent.get("/api/auth/me").expect(401);
    expect((await agent.get("/api/auth/recovery").expect(200)).body.secondStep).toBeUndefined();
    await post("/recovery/password", { password: NEW }, agent).expect(200);
    await agent.get("/api/auth/me").expect(200);
  });

  it("passes the second step with a recovery code", async () => {
    const method = await withApp();
    const { agent } = await opened();
    await answer(agent, { recoveryCode: method.recoveryCodes![0] }).expect(200);
    await post("/recovery/password", { password: NEW }, agent).expect(200);
  });
});

describe("recovery by text", () => {
  const verify = (to: string, code: string, password = NEW, agent = request.agent(app)) =>
    post("/recovery/sms", { to, code, password }, agent);

  for (const [label, to] of [["the phone number", PHONE], ["the typed email", EMAIL]] as const) {
    it(`sets the password with a code asked by ${label}`, async () => {
      await withPhone();
      await ask(to, "sms");
      const agent = request.agent(app);
      await verify(to, await lastCode(), NEW, agent).expect(200);
      await agent.get("/api/auth/me").expect(200);
      await post("/login", { email: EMAIL, password: NEW }).expect(200);
      expect(await inbox(EMAIL)).toHaveLength(1);
    });
  }

  it("gives one answer for a wrong code and an unknown number, and limits tries", async () => {
    await withPhone();
    await ask(PHONE, "sms");
    const code = await lastCode();
    const bad = (await verify(PHONE, wrong(code)).expect(400)).body;
    expect(bad.code).toBe("link_expired");
    expect((await verify("+15550009999", code).expect(400)).body).toEqual(bad);
    for (let i = 0; i < 4; i++) await verify(PHONE, wrong(code)).expect(400);
    await verify(PHONE, code).expect(429);
  });

  it("answers like a wrong code when the account is over its limit", async () => {
    await withPhone();
    await ask(PHONE, "sms");
    const code = await lastCode();
    for (let i = 0; i < 5; i++) await verify(PHONE, wrong(code)).expect(400);
    // The same account by email: nothing tells that it is over.
    await verify(EMAIL, code).expect(400);
  });

  it("asks for the second step, then takes the password without the code (FR-067)", async () => {
    await withPhone();
    const method = await addApp(await logIn());
    await ask(PHONE, "sms");
    const agent = request.agent(app);
    const res = await verify(PHONE, await lastCode(), NEW, agent).expect(401);
    expect(res.body.code).toBe("second_step_required");
    await post("/login", { email: EMAIL, password: PASSWORD }).expect(200);
    await passApp(agent, method);
    await post("/recovery/password", { password: NEW }, agent).expect(200);
    await agent.get("/api/auth/me").expect(200);
  });

  it("never creates a user and sends nothing to a deleted account", async () => {
    const user = await withPhone();
    await prisma.user.update({ where: { id: user.id }, data: { deletedAt: new Date() } });
    for (const to of [PHONE, "+15550009999"]) expect((await ask(to, "sms")).status).toBe(202);
    expect(await texts()).toHaveLength(0);
    expect(await auth.listUsers()).toHaveLength(1);
  });

  it("can send the email when a phone number was typed", async () => {
    await withPhone();
    await ask(PHONE, "email");
    expect(await mailedToken(EMAIL, PATH)).toBeTruthy();
  });
});
