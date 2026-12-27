import request from "supertest";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { limits } from "../src/lib/security/limits";
import { auth } from "../src/lib/supabase/client";
import { fakeGoogle, google, googleAccount } from "./google";
import { app, close, createAccount, inbox, loggedIn, logIn, PASSWORD, prisma, reset } from "./helpers";
import { totp } from "./totp";
import {
  addApp, addPasskey, addText, answer, challenge, finish, givePhone, lastCode, passApp, PHONE, start,
  type Browser,
} from "./twoFactorSetup";

beforeEach(reset);
afterEach(() => vi.restoreAllMocks());
afterAll(close);

const EMAIL = "a@example.com";

const security = async (agent: Browser) => (await agent.get("/api/account/security").expect(200)).body.twoFactor;

/** A browser that has typed a right password and owes the second step. */
async function half() {
  const agent = request.agent(app);
  const res = await agent.post("/api/auth/login").send({ email: EMAIL, password: PASSWORD }).expect(200);
  expect(res.body.user).toBeUndefined();
  return { agent, step: res.body.secondStep };
}

const remove = (agent: Browser, methodId: string, currentPassword: string | undefined = PASSWORD) =>
  agent.delete(`/api/account/two-factor/${methodId}`).send({ currentPassword });

const newCodes = (agent: Browser, currentPassword: string | undefined = PASSWORD) =>
  agent.post("/api/account/recovery-codes").send({ currentPassword });

const wrong = (code: string) => (code === "000000" ? "111111" : "000000");

describe("setting up a method (FR-056, FR-057)", () => {
  it("counts an authenticator app only after a right code", async () => {
    const owner = await loggedIn();
    const { body } = await start(owner, "totp").expect(200);
    expect(body.totp.qr).toMatch(/^data:image\/svg\+xml/);
    expect((await security(owner)).totp).toEqual([]);
    const code = totp(body.totp.secret);
    const res = await finish(owner, body.methodId, { challengeId: body.challengeId, code: wrong(code) }).expect(400);
    expect(res.body.fieldErrors.code).toBeDefined();
    expect((await security(owner)).totp).toEqual([]);
    await finish(owner, body.methodId, { challengeId: body.challengeId, code }).expect(200);
    expect((await security(owner)).totp).toHaveLength(1);
    await owner.get("/api/auth/me").expect(200);
    expect((await inbox(EMAIL))[0]).toContain("A two-factor method was added");
  });

  it("sets up a text message on the confirmed phone", async () => {
    const owner = await loggedIn();
    await givePhone((await prisma.user.findUniqueOrThrow({ where: { email: EMAIL } })).id);
    await addText(owner);
    expect((await security(owner)).sms).toHaveLength(1);
    limits.reset();
    expect((await start(owner, "sms").expect(409)).body.message).toContain("already");
  });

  it("needs a confirmed phone for text messages", async () => {
    const owner = await loggedIn();
    expect((await start(owner, "sms").expect(409)).body.code).toBe("phone_required");
  });

  it("sets up a passkey with a real signature, and signs in with it", async () => {
    const owner = await loggedIn();
    const { methodId, key } = await addPasskey(owner);
    expect((await security(owner)).webauthn).toHaveLength(1);
    const { agent, step } = await half();
    expect(step.methods).toEqual([{ id: methodId, type: "webauthn" }]);
    const { body } = await challenge(agent, methodId).expect(200);
    await answer(agent, { methodId, challengeId: body.challengeId, credential: key.get(body.webauthn) }).expect(200);
    await agent.get("/api/auth/me").expect(200);
  });

  it("can hold two apps and drops one that was never finished", async () => {
    const owner = await loggedIn();
    await start(owner, "totp").expect(200);
    await addApp(owner);
    await addApp(owner);
    const { totp: apps } = await security(owner);
    expect(apps).toHaveLength(2);
    expect(new Set(apps.map((m: { name: string }) => m.name)).size).toBe(2);
  });

  it("needs identity confirmation to add, remove or renew (FR-060)", async () => {
    const owner = await loggedIn();
    const refused = async (req: request.Test) => expect((await req.expect(403)).body.code).toBe("confirm_identity");
    await refused(owner.post("/api/account/two-factor").send({ type: "totp" }));
    const { methodId } = await addApp(owner);
    await refused(owner.delete(`/api/account/two-factor/${methodId}`).send({}));
    await refused(owner.post("/api/account/recovery-codes").send({}));
    await remove(owner, methodId, "wrong").expect(400);
    expect((await security(owner)).totp).toHaveLength(1);
  });

  it("ends the other sessions with the first method only (FR-088)", async () => {
    const owner = await loggedIn();
    const other = await logIn();
    await addApp(owner);
    await owner.get("/api/auth/me").expect(200);
    await other.get("/api/auth/me").expect(401);
  });
});

describe("recovery codes (FR-058)", () => {
  it("are created with the first method, and only then", async () => {
    const owner = await loggedIn();
    expect((await addApp(owner)).recoveryCodes).toHaveLength(10);
    expect((await addApp(owner)).recoveryCodes).toBeUndefined();
    expect((await security(owner)).recoveryCodesLeft).toBe(10);
  });

  it("work once each", async () => {
    const owner = await loggedIn();
    const { recoveryCodes } = await addApp(owner);
    const first = await half();
    await answer(first.agent, { recoveryCode: recoveryCodes![0]!.toUpperCase() }).expect(200);
    await first.agent.get("/api/auth/me").expect(200);
    expect((await security(first.agent)).recoveryCodesLeft).toBe(9);
    const second = await half();
    const res = await answer(second.agent, { recoveryCode: recoveryCodes![0] }).expect(400);
    expect(res.body.fieldErrors.recoveryCode).toBeDefined();
    await second.agent.get("/api/auth/me").expect(401);
  });

  it("are replaced by new ones", async () => {
    const owner = await loggedIn();
    const { recoveryCodes } = await addApp(owner);
    const res = await newCodes(owner).expect(200);
    expect(res.body.recoveryCodes).toHaveLength(10);
    const { agent } = await half();
    await answer(agent, { recoveryCode: recoveryCodes![0] }).expect(400);
    await answer(agent, { recoveryCode: res.body.recoveryCodes[0] }).expect(200);
  });

  it("need a method", async () => {
    const owner = await loggedIn();
    await newCodes(owner).expect(409);
  });

  it("go with the last method, and no second step is asked after it", async () => {
    const owner = await loggedIn();
    const { methodId } = await addApp(owner);
    await remove(owner, methodId).expect(204);
    expect(await security(owner)).toMatchObject({ totp: [], recoveryCodesLeft: null });
    const res = await request(app).post("/api/auth/login").send({ email: EMAIL, password: PASSWORD }).expect(200);
    expect(res.body.user.email).toBe(EMAIL);
    expect((await inbox(EMAIL))[0]).toContain("A two-factor method was removed");
  });

  it("asks for the second step again after removing the method that signed in", async () => {
    const owner = await loggedIn();
    const first = await addApp(owner);
    const second = await addApp(owner);
    await remove(owner, second.methodId).expect(204);
    expect((await owner.get("/api/auth/me").expect(401)).body.code).toBe("second_step_required");
    await passApp(owner, first);
    await owner.get("/api/auth/me").expect(200);
  });
});

describe("the second step (FR-055)", () => {
  it("comes before any data, with the methods to choose from", async () => {
    const owner = await loggedIn();
    await givePhone((await prisma.user.findUniqueOrThrow({ where: { email: EMAIL } })).id);
    const appMethod = await addApp(owner);
    const text = await addText(owner);
    const { agent, step } = await half();
    expect(step.methods.map((m: { type: string }) => m.type).sort()).toEqual(["sms", "totp"]);
    expect(step.recoveryCodes).toBe(true);
    expect(step.phone).toContain("1234");
    expect(step.phone).not.toContain(PHONE);
    for (const path of ["/api/auth/me", "/api/programs", "/api/account/security"]) {
      expect((await agent.get(path).expect(401)).body.code).toBe("second_step_required");
    }
    expect((await agent.get("/api/auth/second-step").expect(200)).body).toEqual(step);
    await passApp(agent, appMethod);
    await agent.get("/api/programs").expect(200);

    limits.reset();
    // Auth itself sends one text a second per method.
    await new Promise((resolve) => setTimeout(resolve, 1100));
    const texted = await half();
    const { body } = await challenge(texted.agent, text.methodId).expect(200);
    expect(body.resendAt).toBeDefined();
    expect((await challenge(texted.agent, text.methodId).expect(429)).body.retryAfter).toBeGreaterThan(0);
    await answer(texted.agent, { methodId: text.methodId, challengeId: body.challengeId, code: await lastCode() }).expect(200);
    await texted.agent.get("/api/auth/me").expect(200);
  });

  it("limits wrong codes (FR-069)", async () => {
    const owner = await loggedIn();
    const { methodId, secret } = await addApp(owner);
    const { agent } = await half();
    const { body } = await challenge(agent, methodId).expect(200);
    const code = totp(secret);
    for (let i = 0; i < 5; i++) await answer(agent, { methodId, challengeId: body.challengeId, code: wrong(code) }).expect(400);
    await answer(agent, { methodId, challengeId: body.challengeId, code }).expect(429);
  });

  it("is asked after a Google sign-in too", async () => {
    fakeGoogle();
    const account = googleAccount("g@example.com");
    const agent = request.agent(app);
    await google(agent, account);
    await agent.get("/api/auth/me").expect(200);
    const session = await auth.verify(
      "magiclink" as never,
      (await auth.generateLink({ type: "magiclink" as never, email: account.email })).hashed_token,
    );
    const factor = await auth.enrollFactor(session.access_token, { factor_type: "totp", friendly_name: "app" });
    const code = totp((factor.totp as { secret: string }).secret);
    const asked = await auth.challengeFactor(session.access_token, factor.id);
    await auth.verifyFactor(session.access_token, factor.id, { challenge_id: asked.id, code });
    const again = request.agent(app);
    const res = await google(again, account);
    expect(res.headers.location).toBe("/second-step");
    expect((await again.get("/api/auth/me").expect(401)).body.code).toBe("second_step_required");
    expect((await again.get("/api/auth/second-step").expect(200)).body.methods).toHaveLength(1);
    // The page first asked for goes along (009 research R13).
    const later = await google(request.agent(app), account, { returnTo: "/login?next=%2F%40coach" });
    expect(later.headers.location).toBe("/second-step?next=%2F%40coach");
  });

  it("needs a session", async () => {
    await request(app).get("/api/auth/second-step").expect(401);
    await createAccount();
  });
});

describe("a phone change", () => {
  it("moves the text method to the new number", async () => {
    const owner = await loggedIn();
    const { id } = await prisma.user.findUniqueOrThrow({ where: { email: EMAIL } });
    await givePhone(id);
    const { methodId } = await addText(owner);
    await owner.post("/api/account/phone").send({ phone: "+15550005678", currentPassword: PASSWORD }).expect(202);
    await owner.post("/api/account/phone/verify").send({ phone: "+15550005678", code: await lastCode() }).expect(204);
    expect((await auth.listFactors(id)).find((f) => f.id === methodId)!.phone).toBe("15550005678");
  });
});
