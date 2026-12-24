import { createHash } from "node:crypto";
import request from "supertest";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { fakeGoogle, google, googleAccount } from "./google";
import { app, close, inbox, loggedIn, logIn, PASSWORD, prisma, reset } from "./helpers";

beforeEach(async () => {
  await reset();
  fakeGoogle();
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});
afterAll(close);

const EMAIL = "a@example.com";
const NEW = "a-brand-new-password-1";
const user = (email = EMAIL) => prisma.user.findUniqueOrThrow({ where: { email } });
const change = (agent: ReturnType<typeof request.agent>, body: object) => agent.put("/api/account/password").send(body);
const login = (email: string, password: string) => request(app).post("/api/auth/login").send({ email, password });

describe("security overview", () => {
  it("shows the methods, without contact details in full", async () => {
    const owner = await loggedIn();
    await prisma.user.update({ where: { email: EMAIL }, data: { passwordChangedAt: new Date("2026-10-02T12:00:00Z") } });
    expect((await owner.get("/api/account/security").expect(200)).body).toEqual({
      email: EMAIL,
      phone: null,
      methods: {
        email: { primary: true, set: true, changedAt: "2026-10-02T12:00:00.000Z" },
        google: { primary: false, linked: false, email: null },
      },
      twoFactor: { totp: [], sms: [], webauthn: [], recoveryCodesLeft: null, removalAt: null },
    });
  });

  it("needs a session", async () => {
    await request(app).get("/api/account/security").expect(401);
  });
});

describe("changing the password (FR-046, FR-066)", () => {
  it("changes nothing with a wrong current password", async () => {
    const owner = await loggedIn();
    const res = await change(owner, { password: NEW, currentPassword: "wrong" }).expect(400);
    expect(res.body.fieldErrors.currentPassword).toBeDefined();
    await login(EMAIL, PASSWORD).expect(200);
    await login(EMAIL, NEW).expect(401);
  });

  it("asks for the current password", async () => {
    const owner = await loggedIn();
    expect((await change(owner, { password: NEW }).expect(403)).body.code).toBe("confirm_identity");
  });

  it("ends the other devices, keeps this one and sends an alert (FR-082)", async () => {
    const owner = await loggedIn();
    const other = await logIn();
    await change(owner, { password: NEW, currentPassword: PASSWORD }).expect(204);
    await owner.get("/api/auth/me").expect(200);
    await other.get("/api/auth/me").expect(401);
    await login(EMAIL, PASSWORD).expect(401);
    await login(EMAIL, NEW).expect(200);
    expect((await user()).passwordChangedAt).not.toBeNull();
    const [mail] = await inbox(EMAIL);
    expect(mail).toContain("Your password was changed");
    expect(mail).not.toContain(NEW);
  });

  it("applies the length and breach rules", async () => {
    const owner = await loggedIn();
    expect((await change(owner, { password: "short-1", currentPassword: PASSWORD }).expect(400)).body.fieldErrors.password)
      .toBeDefined();
    const hash = createHash("sha1").update(NEW).digest("hex").toUpperCase();
    const real = fetch;
    vi.stubGlobal("fetch", (url: string, init?: RequestInit) =>
      String(url).endsWith(`/${hash.slice(0, 5)}`)
        ? Promise.resolve(new Response(`${hash.slice(5)}:3`))
        : real(url, init),
    );
    const res = await change(owner, { password: NEW, currentPassword: PASSWORD }).expect(400);
    expect(res.body.fieldErrors.password[0]).toMatch(/breach/);
    await login(EMAIL, PASSWORD).expect(200);
  });
});

describe("a first password (FR-046, R8)", () => {
  const googleUser = async () => {
    const agent = request.agent(app);
    const account = googleAccount("new@gmail.com");
    await google(agent, account);
    return { agent, account };
  };

  it("needs a confirmation from Google, which works once", async () => {
    const { agent, account } = await googleUser();
    expect((await change(agent, { password: NEW }).expect(403)).body.code).toBe("confirm_identity");
    const res = await google(agent, account, { purpose: "confirm", action: "password", popup: true });
    expect(res.headers.location).toBe("/auth/popup");
    await change(agent, { password: NEW }).expect(204);
    await agent.get("/api/auth/me").expect(200);
    await login("new@gmail.com", NEW).expect(200);
    expect(await user("new@gmail.com")).toMatchObject({ hasPassword: true, primaryMethod: "GOOGLE" });
    expect((await inbox("new@gmail.com"))[0]).toContain("A password was set");
    const security = (await agent.get("/api/account/security").expect(200)).body;
    expect(security.methods).toMatchObject({ email: { set: true, primary: false }, google: { primary: true } });
    // Now there are two methods, so Google may go.
    await agent.delete("/api/account/google").send({ currentPassword: NEW }).expect(204);
    expect(await user("new@gmail.com")).toMatchObject({ googleSub: null, primaryMethod: "EMAIL" });
    await login("new@gmail.com", NEW).expect(200);
  });

  it("refuses a confirmation from another Google account", async () => {
    const { agent } = await googleUser();
    const res = await google(agent, googleAccount("else@gmail.com"), {
      purpose: "confirm",
      action: "password",
      popup: true,
    });
    expect(res.headers.location).toBe("/auth/popup?error=failed");
    await change(agent, { password: NEW }).expect(403);
  });
});
