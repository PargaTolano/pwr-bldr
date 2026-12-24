import request from "supertest";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { limits } from "../src/lib/security/limits";
import { auth } from "../src/lib/supabase/client";
import { fakeGoogle, google, googleAccount } from "./google";
import { type Agent, app, close, createAccount, inbox, loggedIn, PASSWORD, prisma, reset } from "./helpers";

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
const NEW = "new@example.com";
/** A fresh number each time: two pending changes to one number block the second (research R1). */
let numbers = Math.floor(Math.random() * 9000);
const phoneNumber = () => `+1415555${String(1000 + (numbers++ % 9000))}`;

const row = (email = EMAIL) => prisma.user.findUniqueOrThrow({ where: { email } });
const login = (email: string) => request(app).post("/api/auth/login").send({ email, password: PASSWORD });
const wrong = (code: string) => (code === "000000" ? "111111" : "000000");

async function emailCode(to: string): Promise<string> {
  const until = Date.now() + 10_000;
  for (;;) {
    const found = (await inbox(to)).map((text) => text.match(/\b(\d{6})\b/)).find(Boolean);
    if (found) return found[1]!;
    if (Date.now() > until) throw new Error(`no code for ${to}`);
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
}
const textCode = async (phone: string) =>
  (await prisma.$queryRaw<{ otp: string }[]>`SELECT otp FROM testing.sms WHERE phone = ${phone.slice(1)} ORDER BY id DESC`)[0]!.otp;

const askEmail = (agent: Agent, email: string, currentPassword: string | undefined = PASSWORD) =>
  agent.post("/api/account/email").send({ email, currentPassword });
const verifyEmail = (agent: Agent, email: string, code: string) =>
  agent.post("/api/account/email/verify").send({ email, code });
const askPhone = (agent: Agent, phone: string, currentPassword: string | undefined = PASSWORD) =>
  agent.post("/api/account/phone").send({ phone, currentPassword });
const verifyPhone = (agent: Agent, phone: string, code: string) =>
  agent.post("/api/account/phone/verify").send({ phone, code });

describe("changing the email (FR-051)", () => {
  it("changes it only after the code, and tells both addresses (FR-082)", async () => {
    const owner = await loggedIn();
    const res = await askEmail(owner, "New@Example.com").expect(202);
    expect(Date.parse(res.body.resendAt)).toBeGreaterThan(Date.now());
    const code = await emailCode(NEW);
    expect((await row()).email).toBe(EMAIL);
    await login(NEW).expect(401);

    await verifyEmail(owner, NEW, code).expect(204);
    expect((await owner.get("/api/account/security").expect(200)).body.email).toBe(NEW);
    await login(NEW).expect(200);
    await login(EMAIL).expect(401);
    for (const to of [EMAIL, NEW]) {
      const alerts = (await inbox(to)).filter((text) => text.includes("Your email address was changed"));
      expect(alerts).toHaveLength(1);
      expect(alerts[0]).not.toContain(code);
    }
  });

  it("refuses the email of any other account, deleted ones and other letter case included", async () => {
    const owner = await loggedIn();
    await createAccount("taken@example.com");
    const gone = await createAccount("gone@example.com");
    await prisma.user.update({ where: { id: gone.id }, data: { deletedAt: new Date() } });
    for (const email of ["Taken@Example.com", "GONE@example.com"]) {
      const res = await askEmail(owner, email).expect(409);
      expect(res.body.fieldErrors.email).toBeDefined();
    }
    await askEmail(owner, EMAIL).expect(400);
  });

  it("refuses an email that got an account while the code was on its way", async () => {
    const owner = await loggedIn();
    await askEmail(owner, NEW).expect(202);
    const code = await emailCode(NEW);
    await createAccount(NEW);
    await verifyEmail(owner, NEW, code).expect(409);
    expect((await row()).email).toBe(EMAIL);
  });

  it("replaces an unconfirmed registration of that email", async () => {
    const owner = await loggedIn();
    await request(app).post("/api/auth/register").send({ email: NEW, password: "somebody-else-1" }).expect(202);
    await askEmail(owner, NEW).expect(202);
    await verifyEmail(owner, NEW, await emailCode(NEW)).expect(204);
  });

  it("refuses a wrong or an expired code", async () => {
    const owner = await loggedIn();
    await askEmail(owner, NEW).expect(202);
    const code = await emailCode(NEW);
    const res = await verifyEmail(owner, NEW, wrong(code)).expect(400);
    expect(res.body).toMatchObject({ code: "link_expired", fieldErrors: { code: expect.any(Array) } });
    await prisma.$executeRawUnsafe(`UPDATE auth.users SET email_change_sent_at = now() - interval '2 hours'`);
    await verifyEmail(owner, NEW, code).expect(400);
    expect((await row()).email).toBe(EMAIL);
  });

  it("does not accept the code of someone else's change", async () => {
    const owner = await loggedIn();
    const other = await loggedIn("b@example.com");
    await askEmail(owner, NEW).expect(202);
    await verifyEmail(other, NEW, await emailCode(NEW)).expect(400);
    expect((await row()).email).toBe(EMAIL);
    expect((await row("b@example.com")).email).toBe("b@example.com");
  });

  it("limits wrong codes, and new messages", async () => {
    const owner = await loggedIn();
    await askEmail(owner, NEW).expect(202);
    expect((await askEmail(owner, "other@example.com").expect(429)).body.code).toBe("wait");
    const code = await emailCode(NEW);
    for (let i = 0; i < 5; i++) await verifyEmail(owner, NEW, wrong(code)).expect(400);
    await verifyEmail(owner, NEW, code).expect(429);
  });

  it("asks to confirm identity (FR-087)", async () => {
    const owner = await loggedIn();
    expect((await askEmail(owner, NEW, "").expect(403)).body.code).toBe("confirm_identity");
    expect((await askEmail(owner, NEW, "wrong").expect(400)).body.fieldErrors.currentPassword).toBeDefined();
    expect(await inbox(NEW)).toHaveLength(0);
  });

  it("takes a Google confirmation from a user without a password", async () => {
    const agent = request.agent(app);
    const account = googleAccount("g@gmail.com");
    await google(agent, account);
    await agent.post("/api/account/email").send({ email: NEW }).expect(403);
    await google(agent, account, { purpose: "confirm", action: "email", popup: true });
    await agent.post("/api/account/email").send({ email: NEW }).expect(202);
    await verifyEmail(agent, NEW, await emailCode(NEW)).expect(204);
    expect((await agent.get("/api/auth/me").expect(200)).body.user.email).toBe(NEW);
  });

  it("repairs a change interrupted between Auth and our table on the next request (FR-051)", async () => {
    const owner = await loggedIn();
    await auth.updateUser((await row()).id, { email: NEW, email_confirm: true });
    expect((await owner.get("/api/auth/me").expect(200)).body.user.email).toBe(NEW);
    expect((await row(NEW)).email).toBe(NEW);
  });
});

describe("the phone number (FR-052, FR-053)", () => {
  it("is saved after the code, masked, with an alert that hides it", async () => {
    const owner = await loggedIn();
    const phone = phoneNumber();
    await askPhone(owner, phone).expect(202);
    expect((await row()).phone).toBeNull();
    await verifyPhone(owner, phone, await textCode(phone)).expect(204);
    expect((await row()).phone).toBe(phone);
    const security = (await owner.get("/api/account/security").expect(200)).body;
    expect(security.phone).toBe(`+1 (•••) •••-${phone.slice(-4)}`);
    const [mail] = await inbox(EMAIL);
    expect(mail).toContain("Your phone number was changed");
    expect(mail).not.toContain(phone.slice(-10));
  });

  it("changes to another number", async () => {
    const owner = await loggedIn();
    const first = phoneNumber();
    await askPhone(owner, first).expect(202);
    await verifyPhone(owner, first, await textCode(first)).expect(204);
    limits.reset();
    const second = phoneNumber();
    await new Promise((resolve) => setTimeout(resolve, 1100));
    await askPhone(owner, second).expect(202);
    expect((await row()).phone).toBe(first);
    await verifyPhone(owner, second, await textCode(second)).expect(204);
    expect((await row()).phone).toBe(second);
  });

  it("refuses the number of any other account, deleted ones included", async () => {
    const owner = await loggedIn();
    const gone = await createAccount("gone@example.com");
    const phone = phoneNumber();
    await prisma.user.update({ where: { id: gone.id }, data: { phone, deletedAt: new Date() } });
    const res = await askPhone(owner, phone).expect(409);
    expect(res.body.fieldErrors.phone).toBeDefined();
    await askPhone(owner, "12345").expect(400);
  });

  it("refuses a wrong code and limits them", async () => {
    const owner = await loggedIn();
    const phone = phoneNumber();
    await askPhone(owner, phone).expect(202);
    const code = await textCode(phone);
    const res = await verifyPhone(owner, phone, wrong(code)).expect(400);
    expect(res.body.code).toBe("link_expired");
    for (let i = 0; i < 4; i++) await verifyPhone(owner, phone, wrong(code)).expect(400);
    await verifyPhone(owner, phone, code).expect(429);
    expect((await row()).phone).toBeNull();
  });

  it("asks to confirm identity, and needs text messages configured", async () => {
    const owner = await loggedIn();
    const phone = phoneNumber();
    expect((await askPhone(owner, phone, "").expect(403)).body.code).toBe("confirm_identity");
    vi.stubEnv("SMS_ENABLED", "false");
    expect((await askPhone(owner, phone).expect(409)).body.code).toBe("not_configured");
    vi.unstubAllEnvs();
  });
});
