import request from "supertest";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "../src/lib/supabase/client";
import { fakeGoogle, google, googleAccount, seen, sha256 } from "./google";
import { app, close, createAccount, inbox, loggedIn, logIn, PASSWORD, prisma, reset } from "./helpers";

beforeEach(async () => {
  await reset();
  fakeGoogle();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
});
afterAll(close);

const EMAIL = "a@example.com";
const user = (email = EMAIL) => prisma.user.findUniqueOrThrow({ where: { email } });
const browser = () => request.agent(app);
const link = async (agent: Awaited<ReturnType<typeof loggedIn>>, account = googleAccount("me@gmail.com")) => {
  const res = await google(agent, account, { purpose: "link", returnTo: "/account/security" });
  return { res, account };
};

describe("going to Google", () => {
  it("sends state, a hashed nonce and PKCE", async () => {
    const res = await browser().get("/api/auth/google?purpose=login&returnTo=/login").expect(302);
    const url = new URL(res.headers.location!);
    expect(url.origin).toBe("https://accounts.google.com");
    expect(url.searchParams.get("client_id")).toBe("test-client");
    expect(url.searchParams.get("redirect_uri")).toBe("http://localhost:5173/api/auth/google/callback");
    expect(url.searchParams.get("state")).toBeTruthy();
    expect(url.searchParams.get("nonce")).toMatch(/^[0-9a-f]{64}$/);
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
  });

  it("gives Google the hash of the nonce and Auth the original (T065)", async () => {
    await google(browser(), googleAccount("new@gmail.com"));
    expect(seen.grantNonce).not.toBe("");
    expect(seen.tokenNonce).toBe(sha256(seen.grantNonce));
  });

  it("is not available when not configured", async () => {
    vi.stubEnv("GOOGLE_ENABLED", "false");
    const res = await browser().get("/api/auth/google?purpose=login&returnTo=/login").expect(409);
    expect(res.body.code).toBe("not_configured");
  });

  it.each(["https://evil.example", "//evil.example", "/\\evil.example", "login"])("refuses returnTo %s", async (returnTo) => {
    await browser().get(`/api/auth/google?purpose=login&returnTo=${encodeURIComponent(returnTo)}`).expect(400);
  });

  it("needs a session to link or confirm", async () => {
    await browser().post("/api/account/google").send({ currentPassword: PASSWORD }).expect(401);
    await browser().get("/api/auth/google?purpose=confirm&action=password&returnTo=/").expect(401);
  });
});

describe("signing in (R7)", () => {
  it("goes back to the login page with the page first asked for (009 R13)", async () => {
    const res = await google(browser(), googleAccount("new@gmail.com"), { returnTo: "/login?next=%2F%40coach" });
    expect(res.headers.location).toBe("/login?next=%2F%40coach");
  });

  it("creates an account for a new email, with Google as primary and no password", async () => {
    const agent = browser();
    const res = await google(agent, googleAccount("New@gmail.com"));
    expect(res.headers.location).toBe("/login");
    await agent.get("/api/auth/me").expect(200);
    expect(await user("new@gmail.com")).toMatchObject({
      primaryMethod: "GOOGLE",
      hasPassword: false,
      googleSub: expect.any(String),
    });
  });

  it("signs a linked user in, whatever the Google email is now", async () => {
    const owner = await loggedIn();
    const { account } = await link(owner);
    const agent = browser();
    await google(agent, { ...account, email: "changed@gmail.com" });
    expect((await agent.get("/api/auth/me").expect(200)).body.user.email).toBe(EMAIL);
  });

  it.each([
    ["an account", false],
    ["a deleted account", true],
  ])("refuses the email of %s and sends nothing to Auth", async (_, deleted) => {
    const account = await createAccount();
    if (deleted) await prisma.user.update({ where: { id: account.id }, data: { deletedAt: new Date() } });
    const agent = browser();
    const res = await google(agent, googleAccount("A@Example.com"));
    expect(res.headers.location).toBe("/login?error=use_password");
    expect(seen.grants).toBe(0);
    await agent.get("/api/auth/me").expect(401);
    expect((await user()).googleSub).toBeNull();
  });

  it("refuses a linked account that was deleted", async () => {
    const owner = await loggedIn();
    const { account } = await link(owner);
    await prisma.user.update({ where: { email: EMAIL }, data: { deletedAt: new Date() } });
    seen.grants = 0;
    const res = await google(browser(), account);
    expect(res.headers.location).toBe("/login?error=failed");
    expect(seen.grants).toBe(0);
  });

  it("replaces an unconfirmed registration with the same email", async () => {
    await request(app).post("/api/auth/register").send({ email: EMAIL, password: PASSWORD }).expect(202);
    const agent = browser();
    await google(agent, googleAccount(EMAIL));
    await agent.get("/api/auth/me").expect(200);
    await request(app).post("/api/auth/login").send({ email: EMAIL, password: PASSWORD }).expect(401);
  });

  it("refuses an unverified Google email", async () => {
    const res = await google(browser(), { ...googleAccount("new@gmail.com"), email_verified: false });
    expect(res.headers.location).toBe("/login?error=email_unavailable");
    expect(await prisma.user.count()).toBe(0);
  });

  it.each([{ state: "wrong" }, { nonce: "wrong" }])("refuses a wrong %o", async (options) => {
    const res = await google(browser(), googleAccount("new@gmail.com"), options);
    expect(res.headers.location).toContain("error=failed");
    expect(await prisma.user.count()).toBe(0);
  });

  it("says so when the person cancels, also in a popup", async () => {
    const agent = browser();
    const start = await agent.get("/api/auth/google?purpose=login&returnTo=/login&popup=1").expect(302);
    const state = new URL(start.headers.location!).searchParams.get("state");
    const res = await agent.get(`/api/auth/google/callback?error=access_denied&state=${state}`).expect(302);
    expect(res.headers.location).toBe("/auth/popup?error=cancelled");
  });

  it("ends the popup on its own page", async () => {
    const res = await google(browser(), googleAccount("new@gmail.com"), { popup: true });
    expect(res.headers.location).toBe("/auth/popup");
  });

  it("refuses a user id from Auth that is not the expected one", async () => {
    const owner = await loggedIn();
    const { account } = await link(owner);
    await createAccount("other@example.com");
    const other = await auth.passwordGrant("other@example.com", PASSWORD);
    vi.mocked(auth.idTokenGrant).mockResolvedValue(other);
    const agent = browser();
    const res = await google(agent, account);
    expect(res.headers.location).toBe("/login?error=failed");
    await agent.get("/api/auth/me").expect(401);
    await expect(auth.currentUser(other.access_token)).rejects.toThrow();
  });
});

describe("linking", () => {
  it("links from Security, keeps the session and sends an alert", async () => {
    const owner = await loggedIn();
    const { res, account } = await link(owner);
    expect(res.headers.location).toBe("/account/security");
    expect((await user()).googleSub).toBe(account.sub);
    const security = (await owner.get("/api/account/security").expect(200)).body;
    expect(security.methods.google).toEqual({ primary: false, linked: true, email: "me@gmail.com" });
    expect((await inbox(EMAIL))[0]).toContain("Google was linked");
  });

  it("needs the current password to start, and cannot be started by a visit (FR-087)", async () => {
    const owner = await loggedIn();
    const start = (body: object) => owner.post("/api/account/google").send(body);
    expect((await start({}).expect(403)).body.code).toBe("confirm_identity");
    expect((await start({ currentPassword: "wrong" }).expect(400)).body.fieldErrors.currentPassword).toBeDefined();
    await owner.get("/api/auth/google?purpose=link&returnTo=/account/security").expect(400);
  });

  it("refuses a Google account linked to another user", async () => {
    const owner = await loggedIn();
    const { account } = await link(owner);
    const other = await loggedIn("other@example.com");
    const { res } = await link(other, account);
    expect(res.headers.location).toBe("/account/security?error=already_linked");
    expect((await user("other@example.com")).googleSub).toBeNull();
  });
});

describe("unlinking (FR-048, FR-087)", () => {
  const unlink = (agent: Awaited<ReturnType<typeof loggedIn>>, body: object = {}) =>
    agent.delete("/api/account/google").set("Content-Type", "application/json").send(body);

  it("needs identity confirmation, then unlinks, keeps the email and alerts", async () => {
    const owner = await loggedIn();
    const { account } = await link(owner);
    expect((await unlink(owner).expect(403)).body.code).toBe("confirm_identity");
    await unlink(owner, { currentPassword: "wrong" }).expect(400);
    await unlink(owner, { currentPassword: PASSWORD }).expect(204);
    expect(await user()).toMatchObject({ googleSub: null, primaryMethod: "EMAIL" });
    expect((await owner.get("/api/auth/me").expect(200)).body.user.email).toBe(EMAIL);
    expect((await inbox(EMAIL))[0]).toContain("Google was unlinked");
    await logIn();
    const res = await google(browser(), account);
    // No longer linked: its email belongs to nobody, so it is a new account.
    expect(res.headers.location).toBe("/login");
    expect(await prisma.user.count()).toBe(2);
  });

  it("never removes the last sign-in method", async () => {
    const agent = browser();
    await google(agent, googleAccount("new@gmail.com"));
    const res = await unlink(agent).expect(409);
    expect(res.body.message).toBe("You need at least one way to sign in.");
    expect((await user("new@gmail.com")).googleSub).not.toBeNull();
  });
});
