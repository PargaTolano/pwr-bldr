import { hash } from "@node-rs/argon2";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { limits } from "../src/lib/security/limits";
import { auth } from "../src/lib/supabase/client";
import {
  app, close, createAccount, inbox, JSON_TYPE, logIn, loggedIn, mailedToken, PASSWORD, prisma, reset,
} from "./helpers";
import { totp } from "./totp";

const creds = { email: "a@example.com", password: PASSWORD };
const INCORRECT = "Email or password is incorrect.";

beforeEach(reset);
afterAll(close);

const attempt = (body: object) => request(app).post("/api/auth/login").send(body);

describe("login, logout and me", () => {
  it("logs in with a session in httpOnly cookies", async () => {
    await createAccount();
    const res = await attempt({ ...creds, email: " A@Example.com " }).expect(200);
    expect(res.body.user).toMatchObject({ email: creds.email, handle: "a", displayName: null, pictureUrl: null });
    expect(JSON.stringify(res.body)).not.toContain("token");
    for (const cookie of res.headers["set-cookie"] as unknown as string[]) expect(cookie).toContain("HttpOnly");
    const agent = await logIn();
    expect((await agent.get("/api/auth/me").expect(200)).body.user.email).toBe(creds.email);
  });

  it("gives one message for every login failure", async () => {
    const user = await createAccount();
    const fail = async (body: object) => (await attempt(body).expect(401)).body.message;
    expect(await fail({ ...creds, password: "wrongpassword" })).toBe(INCORRECT);
    expect(await fail({ ...creds, email: "b@example.com" })).toBe(INCORRECT);
    await prisma.user.update({ where: { id: user.id }, data: { deletedAt: new Date() } });
    await auth.updateUser(user.id, { ban_duration: "876000h" });
    expect(await fail(creds)).toBe(INCORRECT);
  });

  it("refuses a deleted account even when Auth has not blocked it yet", async () => {
    const user = await createAccount();
    await prisma.user.update({ where: { id: user.id }, data: { deletedAt: new Date() } });
    expect((await attempt(creds).expect(401)).body.message).toBe(INCORRECT);
  });

  it("tells a user who was not moved, only after the right password (FR-084)", async () => {
    await prisma.user.create({ data: { email: creds.email, handle: "a", passwordHash: await hash("password123") } });
    const right = await attempt({ ...creds, password: "password123" }).expect(403);
    expect(right.body.code).toBe("account_not_moved");
    expect((await attempt({ ...creds, password: "wrongpassword" }).expect(401)).body.message).toBe(INCORRECT);
  });

  it("says the email is not confirmed only after the right password", async () => {
    await auth.createUser({ ...creds, email_confirm: false });
    expect((await attempt({ ...creds, password: "wrongpassword" }).expect(401)).body.message).toBe(INCORRECT);
    expect((await attempt(creds).expect(403)).body.code).toBe("email_not_confirmed");
  });

  it("delays repeated wrong passwords for a known and an unknown email alike", async () => {
    await createAccount();
    for (const email of [creds.email, "nobody@example.com"]) {
      const times: number[] = [];
      for (let i = 0; i < 4; i++) {
        const start = Date.now();
        await attempt({ email, password: "wrongpassword" }).expect(401);
        times.push(Date.now() - start);
      }
      expect(times[2]).toBeLessThan(900);
      expect(times[3]).toBeGreaterThanOrEqual(1000);
    }
  });

  it("answers with the second step when the account has two-factor", async () => {
    await createAccount();
    const session = await auth.passwordGrant(creds.email, creds.password);
    const factor = await auth.enrollFactor(session.access_token, { factor_type: "totp", friendly_name: "app" });
    const { secret } = factor.totp as { secret: string };
    const challenge = await auth.challengeFactor(session.access_token, factor.id);
    await auth.verifyFactor(session.access_token, factor.id, { challenge_id: challenge.id, code: totp(secret) });
    const agent = request.agent(app);
    const res = await agent.post("/api/auth/login").send(creds).expect(200);
    expect(res.body).toEqual({ secondStep: { methods: [{ id: factor.id, type: "totp" }], recoveryCodes: false, phone: null } });
    expect((await agent.get("/api/programs").expect(401)).body.code).toBe("second_step_required");
    await agent.post("/api/auth/logout").set(JSON_TYPE).expect(204);
  });

  it("ends the session on logout, in Auth too", async () => {
    const agent = await loggedIn();
    const before = await agent.get("/api/auth/me").expect(200);
    const cookies = (before.headers["set-cookie"] as unknown as string[]).map((c) => c.split(";")[0]).join("; ");
    await agent.post("/api/auth/logout").set(JSON_TYPE).expect(204);
    await agent.get("/api/auth/me").expect(401);
    // A copy of the old cookies is useless (FR-028).
    await request(app).get("/api/auth/me").set("Cookie", cookies).expect(401);
  });

  it("copies an email changed in Auth on the next request", async () => {
    const agent = await loggedIn();
    const user = await prisma.user.findFirstOrThrow();
    await auth.updateUser(user.id, { email: "new@example.com", email_confirm: true });
    await agent.get("/api/auth/me").expect(200);
    expect((await prisma.user.findFirstOrThrow()).email).toBe("new@example.com");
  });

  it("rejects changing requests that are not JSON", async () => {
    await request(app).post("/api/auth/login").type("form").send(creds).expect(400);
  });

  it("returns no internals for malformed JSON", async () => {
    const res = await request(app).post("/api/auth/login").set(JSON_TYPE).send("{bad").expect(400);
    expect(res.body).toEqual({ message: "The request could not be read." });
  });
});

const register = (body: object = creds) => request(app).post("/api/auth/register").send(body);
const confirm = (token: string) => request(app).post("/api/auth/confirm").send({ token });
/** Lets the next message to the same address go at once. */
const later = () => limits.reset();

describe("registration", () => {
  it("sends a link and gives no access before it is opened", async () => {
    const res = await register({ ...creds, email: "A@Example.com" }).expect(202);
    expect(res.body).toEqual({ email: creds.email, resendAt: expect.any(String) });
    expect(res.headers["set-cookie"]).toBeUndefined();
    expect(await prisma.user.count()).toBe(0);
    expect((await attempt(creds).expect(403)).body.code).toBe("email_not_confirmed");
  });

  it("enters the app through the link, which works once", async () => {
    await register().expect(202);
    const token = await mailedToken(creds.email);
    const agent = request.agent(app);
    const res = await agent.post("/api/auth/confirm").send({ token }).expect(200);
    expect(res.body.user).toMatchObject({ email: creds.email, handle: "a" });
    await agent.get("/api/programs").expect(200);
    expect((await confirm(token).expect(400)).body.code).toBe("link_expired");
    await attempt(creds).expect(200);
  });

  it("rejects the email of any account, deleted ones included, in any case (R-14)", async () => {
    await createAccount();
    for (const email of [creds.email, "A@Example.com"]) {
      expect((await register({ ...creds, email }).expect(409)).body.message).toBe("This email is already in use.");
    }
    await prisma.user.updateMany({ data: { deletedAt: new Date() } });
    await register().expect(409);
    expect(await inbox(creds.email)).toEqual([]);
  });

  it("lets only the second password and link work after registering again", async () => {
    await register().expect(202);
    const first = await mailedToken(creds.email);
    later();
    await register({ ...creds, password: "second-password-2" }).expect(202);
    expect((await confirm(first).expect(400)).body.code).toBe("link_expired");
    const second = await mailedToken(creds.email);
    await confirm(second).expect(200);
    await attempt(creds).expect(401);
    await attempt({ ...creds, password: "second-password-2" }).expect(200);
  });

  it("replaces the link on resend and keeps the password", async () => {
    await register().expect(202);
    const first = await mailedToken(creds.email);
    later();
    await request(app).post("/api/auth/register/resend").send({ email: creds.email }).expect(202);
    const second = await mailedToken(creds.email);
    expect(second).not.toBe(first);
    await confirm(first).expect(400);
    await confirm(second).expect(200);
    await attempt(creds).expect(200);
  });

  it("answers resend the same for any email, and creates nothing", async () => {
    await createAccount("known@example.com");
    for (const email of ["known@example.com", "nobody@example.com"]) {
      const res = await request(app).post("/api/auth/register/resend").send({ email }).expect(202);
      expect(res.body).toEqual({});
      expect(await inbox(email)).toEqual([]);
    }
    expect((await auth.listUsers()).map((u) => u.email)).toEqual(["known@example.com"]);
  });

  it("limits messages to one address", async () => {
    await register().expect(202);
    const res = await register().expect(429);
    expect(res.body).toMatchObject({ code: "wait", retryAfter: expect.any(Number) });
  });

  it("rejects a password that breaks the rules", async () => {
    for (const password of ["short-pass1", "no number or symbol here".replace(/ /g, "x")]) {
      const res = await register({ ...creds, password }).expect(400);
      expect(res.body.fieldErrors.password).toBeDefined();
    }
    expect(await auth.listUsers()).toEqual([]);
  });

  it("gives the next free handle, also to two that arrive together", async () => {
    await createAccount("kim@a.com");
    const emails = ["kim@b.com", "kim@c.com"];
    for (const email of emails) await register({ email, password: PASSWORD }).expect(202);
    const tokens = await Promise.all(emails.map((email) => mailedToken(email)));
    await Promise.all(tokens.map((token) => confirm(token).expect(200)));
    const handles = (await prisma.user.findMany()).map((u) => u.handle).sort();
    expect(handles).toEqual(["kim", "kim2", "kim3"]);
  });

  it("writes our row on the next request if it was missing", async () => {
    const agent = await loggedIn();
    await prisma.user.deleteMany();
    expect((await agent.get("/api/auth/me").expect(200)).body.user.handle).toBe("a");
  });

  it("tells whether Google and texts are configured", async () => {
    const res = await request(app).get("/api/auth/config").expect(200);
    expect(res.body).toEqual({ google: true, sms: true });
  });
});
