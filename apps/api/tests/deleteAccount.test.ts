import request from "supertest";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { auth, AuthUnavailable } from "../src/lib/supabase/client";
import { fakeGoogle, google, googleAccount } from "./google";
import {
  type Agent,
  app,
  close,
  getProgram,
  inbox,
  JSON_TYPE,
  loggedIn,
  logIn,
  PASSWORD,
  prisma,
  publish,
  reset,
  save,
  savedProgram,
  seedExercises,
  shareProgram,
  users,
} from "./helpers";
import { givePhone, PHONE } from "./twoFactorSetup";

beforeEach(async () => {
  await reset();
  await seedExercises();
  fakeGoogle();
});
afterEach(() => vi.restoreAllMocks());
afterAll(close);

const EMAIL = "a@example.com";
const OWNER = "owner@example.com";
const ANA = "ana@example.com";
const BEN = "ben@example.com";
const account = (email = EMAIL) => prisma.user.findUniqueOrThrow({ where: { email } });
const remove = (agent: ReturnType<typeof request.agent>, currentPassword: string | undefined = PASSWORD) =>
  agent.delete("/api/account").send({ currentPassword });
const programRow = (id: string) => prisma.program.findUniqueOrThrow({ where: { id } });
const historyOf = (programId: string) =>
  prisma.programHistory.findMany({ where: { programId }, orderBy: { sequence: "asc" } });

/** A coached copy of a new program for `trainee`. */
async function coach(agent: Agent, trainee: string) {
  const { program } = await savedProgram(agent, `Plan for ${trainee}`);
  return (await shareProgram(agent, program.id, trainee, "TRAINEE").expect(201)).body.coachedCopyId as string;
}

describe("confirming who is asking (FR-070)", () => {
  it("deletes nothing with a wrong or missing password", async () => {
    const owner = await loggedIn();
    expect((await remove(owner, "wrong").expect(400)).body.fieldErrors.currentPassword).toBeDefined();
    expect((await owner.delete("/api/account").set(JSON_TYPE).expect(403)).body.code).toBe("confirm_identity");
    expect((await account()).deletedAt).toBeNull();
    await owner.get("/api/auth/me").expect(200);
    await logIn();
  });

  it("needs a session", async () => {
    await request(app).delete("/api/account").send({ currentPassword: PASSWORD }).expect(401);
  });

  it("asks a user without a password for Google, for this action only", async () => {
    const agent = request.agent(app);
    const mine = googleAccount("new@gmail.com");
    await google(agent, mine);
    await google(agent, mine, { purpose: "confirm", action: "email", popup: true });
    expect((await agent.delete("/api/account").send({}).expect(403)).body.code).toBe("confirm_identity");
    await google(agent, mine, { purpose: "confirm", action: "delete-account", popup: true });
    await agent.delete("/api/account").send({}).expect(204);
    expect((await account("new@gmail.com")).deletedAt).not.toBeNull();

    const again = await google(request.agent(app), mine);
    expect(again.headers.location).toBe("/login?error=failed");
  });
});

describe("a closed account (FR-071, R-10)", () => {
  it("is signed out everywhere, cannot come back, and says so by email", async () => {
    const owner = await loggedIn();
    const other = await logIn();
    const res = await remove(owner).expect(204);
    const cookies = res.headers["set-cookie"] as unknown as string[];
    expect(cookies.filter((c) => c.startsWith("pb_access=")).at(-1)).toMatch(/^pb_access=;/);
    for (const agent of [owner, other]) await agent.get("/api/auth/me").expect(401);

    const login = await request(app).post("/api/auth/login").send({ email: EMAIL, password: PASSWORD }).expect(401);
    expect(login.body.message).toBe("Email or password is incorrect.");
    await request(app).post("/api/auth/register").send({ email: EMAIL.toUpperCase(), password: PASSWORD }).expect(409);
    const [mail] = await inbox(EMAIL);
    expect(mail).toContain("Your account was deleted");
    expect(mail).not.toContain("forgot-password");
  });

  it("is closed at once even when Auth cannot be told", async () => {
    const owner = await loggedIn();
    const other = await logIn();
    vi.spyOn(auth, "updateUser").mockRejectedValue(new AuthUnavailable("down"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    await remove(owner).expect(204);
    await other.get("/api/auth/me").expect(401);
    await request(app).post("/api/auth/login").send({ email: EMAIL, password: PASSWORD }).expect(401);
  });

  it("keeps every row, and its handle and phone stay taken", async () => {
    const owner = await loggedIn();
    const before = await prisma.user.update({ where: { email: EMAIL }, data: { handle: "taken-one" } });
    await givePhone(before.id);
    const { program } = await savedProgram(owner);
    const [sets, history] = await Promise.all([prisma.exerciseSet.count(), prisma.programHistory.count()]);
    await remove(owner).expect(204);

    expect(await account()).toMatchObject({ id: before.id, handle: before.handle, phone: PHONE });
    expect(await programRow(program.id)).toMatchObject({ ownerId: before.id, deletedAt: null });
    expect(await prisma.exerciseSet.count()).toBe(sets);
    expect(await prisma.programHistory.count()).toBe(history);

    const ben = await loggedIn(BEN);
    const profile = {
      handle: "Taken-One",
      displayName: "",
      bio: "",
      showReviews: true,
      featurePrograms: true,
      acceptTrainees: false,
      removePicture: false,
    };
    await ben
      .put("/api/account/profile")
      .set("X-Requested-With", "pwr-bldr")
      .field("data", JSON.stringify(profile))
      .expect(409);
    await ben.post("/api/account/phone").send({ phone: PHONE, currentPassword: PASSWORD }).expect(409);
  });

  it("drops a pending two-factor removal", async () => {
    const owner = await loggedIn();
    const { id: userId } = await account();
    const removal = await prisma.twoFactorRemoval.create({
      data: {
        userId,
        confirmTokenHash: "0".repeat(64),
        confirmExpiresAt: new Date(),
        confirmedAt: new Date(),
        removeAt: new Date(Date.now() + 60_000),
      },
    });
    await remove(owner).expect(204);
    expect((await prisma.twoFactorRemoval.findUniqueOrThrow({ where: { id: removal.id } })).cancelledAt).not.toBeNull();
  });
});

describe("settling coaching (FR-072, SC-008)", () => {
  it("gives every trainee their copy, with one history entry each", async () => {
    const { owner, ana, ben } = await users();
    const copies = [
      { id: await coach(owner, ANA), email: ANA, agent: ana },
      { id: await coach(owner, BEN), email: BEN, agent: ben },
    ];
    const before = await Promise.all(copies.map(({ id }) => historyOf(id)));
    await remove(owner).expect(204);
    for (const [i, { id, email, agent }] of copies.entries()) {
      const { id: trainee } = await account(email);
      expect((await programRow(id)).ownerId).toBe(trainee);
      const copy = await getProgram(agent, id);
      expect(copy.access).toMatchObject({ role: "OWNER", trainee: null });
      const entries = await historyOf(id);
      expect(entries).toHaveLength(before[i]!.length + 1);
      expect(entries.at(-1)).toMatchObject({ ownerId: trainee, prevHash: before[i]!.at(-1)!.hash });
      // The new owner goes on from that entry (R-08).
      await save(agent, { ...copy, name: "Mine now" }).expect(200);
    }
    expect(await prisma.programShare.count({ where: { level: "TRAINEE", revokedAt: null } })).toBe(0);
  });

  it("changes nothing, the account included, when one transfer fails", async () => {
    const { owner } = await users();
    const copies = [await coach(owner, ANA), await coach(owner, BEN)];
    const history = await import("../src/modules/history/service");
    const real = history.appendHistory;
    let calls = 0;
    const spy = vi.spyOn(history, "appendHistory").mockImplementation((...args) => {
      if (++calls === 2) return Promise.reject(new Error("boom"));
      return real(...args);
    });
    await remove(owner).expect(500);
    spy.mockRestore();
    const me = await account(OWNER);
    expect(me.deletedAt).toBeNull();
    for (const id of copies) expect((await programRow(id)).ownerId).toBe(me.id);
    expect(await prisma.programShare.count({ where: { level: "TRAINEE", revokedAt: null } })).toBe(2);
    await owner.get("/api/auth/me").expect(200);
    await logIn(OWNER);
    expect(await inbox(OWNER)).toEqual([]);
  });

  it("settles both sides for a coach who also trains", async () => {
    const { owner, ana, ben } = await users();
    const asTrainee = await coach(ben, OWNER);
    const asCoach = await coach(owner, ANA);
    await remove(owner).expect(204);
    expect((await programRow(asTrainee)).ownerId).toBe((await account(OWNER)).id);
    expect((await getProgram(ben, asTrainee)).access).toMatchObject({ role: "FORMER_COACH", traineeDeleted: true });
    expect((await getProgram(ana, asCoach)).access.role).toBe("OWNER");
  });

  it("leaves the copy with a deleted trainee when the coach goes later", async () => {
    const { owner, ana } = await users();
    const copy = await coach(owner, ANA);
    await remove(ana).expect(204);
    const entries = (await historyOf(copy)).length;
    await remove(owner).expect(204);
    expect((await programRow(copy)).ownerId).toBe((await account(ANA)).id);
    expect(await historyOf(copy)).toHaveLength(entries);
  });

  it("lets coach and trainee delete their accounts at the same moment", async () => {
    const { owner, ana } = await users();
    const copy = await coach(owner, ANA);
    const results = await Promise.all([remove(owner), remove(ana)]);
    expect(results.map((r) => r.status)).toEqual([204, 204]);
    expect((await programRow(copy)).ownerId).toBe((await account(ANA)).id);
  });

  it.each([OWNER, ANA])("starts no coaching while %s is being deleted", async (leaving) => {
    const { owner } = await users();
    const { program } = await savedProgram(owner);
    let sharing!: Promise<request.Response>;
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { email: leaving }, data: { deletedAt: new Date() } });
      sharing = shareProgram(owner, program.id, ANA, "TRAINEE").then((res) => res);
      await new Promise((resolve) => setTimeout(resolve, 500));
    });
    expect((await sharing).status).toBe(leaving === OWNER ? 401 : 400);
    expect(await prisma.programShare.count()).toBe(0);
  });
});

describe("programs shared outside coaching (FR-085, FR-074)", () => {
  it("stay with the same people and permissions, and nobody can change who has them", async () => {
    const { owner, ana, ben } = await users();
    const { program } = await savedProgram(owner);
    const full = (await shareProgram(owner, program.id, ANA, "FULL").expect(201)).body.share;
    await shareProgram(owner, program.id, BEN, "VIEW_COPY").expect(201);
    await remove(owner).expect(204);

    const seen = await getProgram(ana, program.id);
    expect(seen.access.role).toBe("FULL");
    await save(ana, { ...seen, name: "Edited" }).expect(200);
    const viewed = await getProgram(ben, program.id);
    expect(viewed).toMatchObject({ name: "Edited", access: { role: "VIEW_COPY" } });
    await save(ben, viewed).expect(403);

    for (const agent of [ana, ben]) {
      await agent.get(`/api/programs/${program.id}/shares`).expect(403);
      await shareProgram(agent, program.id, "x@example.com", "FULL").expect(403);
      await agent.delete(`/api/programs/${program.id}/shares/${full.id}`).set(JSON_TYPE).expect(403);
      await agent.delete(`/api/programs/${program.id}`).set(JSON_TYPE).expect(403);
    }
    expect((await programRow(program.id)).ownerId).toBe((await account(OWNER)).id);
  });

  it("keeps public programs open to everyone", async () => {
    const { owner, ana } = await users();
    const { program } = await savedProgram(owner);
    await publish(owner, program.id);
    await remove(owner).expect(204);
    expect((await getProgram(ana, program.id)).access.role).toBe("VISITOR");
    expect(JSON.stringify((await ana.get("/api/hub/programs").expect(200)).body)).toContain(program.id);
  });
});
