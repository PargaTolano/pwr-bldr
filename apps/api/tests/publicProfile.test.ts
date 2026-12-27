import { randomUUID } from "node:crypto";
import type { HubProgramList, PublicProfile } from "@pwr-bldr/shared";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { type Agent, app, close, loggedIn, prisma, reset, savedProgram, seedExercises, shareProgram, users } from "./helpers";

beforeEach(reset);
afterAll(close);

const OWNER = "owner@example.com";
const hex = () => (randomUUID() + randomUUID()).replace(/-/g, "").slice(0, 64);
const setUser = (email: string, data: Parameters<typeof prisma.user.update>[0]["data"]) =>
  prisma.user.update({ where: { email }, data });

/** Programs written directly, public unless told otherwise, with their copies. */
async function programs(email: string, list: { name: string; copies?: number; private?: boolean; deleted?: boolean }[]) {
  const { id: ownerId } = await prisma.user.findUniqueOrThrow({ where: { email } });
  for (const { name, copies = 0, private: hidden, deleted } of list) {
    const { id } = await prisma.program.create({
      data: {
        ownerId, name, unitSystem: "METRIC", visibility: hidden ? "PRIVATE" : "PUBLIC", planHash: hidden ? null : hex(),
        deletedAt: deleted ? new Date() : null,
      },
    });
    await prisma.program.createMany({
      data: Array.from({ length: copies }, () => ({
        ownerId, name: "copy", unitSystem: "METRIC" as const, copiedFromId: id, copiedByOther: true, deletedAt: new Date(),
      })),
    });
  }
}

const profile = async (agent: Agent, handle = "owner") =>
  (await agent.get(`/api/profiles/${handle}`).expect(200)).body as PublicProfile;

describe("GET /profiles/:handle (009 US7)", () => {
  it("needs a session", async () => {
    await request(app).get("/api/profiles/owner").expect(401);
  });

  it("gives the header values for the handle in any letter case", async () => {
    const { owner, ben } = await users();
    const joined = new Date("2025-03-04T10:00:00.000Z");
    await setUser(OWNER, { displayName: "Coach Rivera", bio: "Lifts.", createdAt: joined });
    await programs(OWNER, [{ name: "A" }, { name: "Hidden", private: true }, { name: "Gone", deleted: true }]);
    const seen = await profile(ben, "OWNER");
    expect(seen).toMatchObject({
      handle: "@owner", displayName: "Coach Rivera", bio: "Lifts.", pictureUrl: null, joinedAt: joined.toISOString(),
      publicPrograms: 1, coach: null, reviews: null, viewer: { own: false },
    });
    expect((await profile(owner)).viewer.own).toBe(true);
  });

  it("does not read _ and % in a handle as wildcards", async () => {
    const ben = await loggedIn("ben@example.com");
    await loggedIn("a_b@example.com");
    expect((await profile(ben, "a_b")).handle).toBe("@a_b");
    await ben.get("/api/profiles/b_n").expect(404);
    await ben.get("/api/profiles/%25").expect(404);
  });

  it("counts each active trainee once, without deleted accounts and ended coaching", async () => {
    const { owner, ben } = await users();
    await loggedIn("carl@example.com");
    await seedExercises();
    const { program } = await savedProgram(owner);
    for (const email of ["ana@example.com", "ana@example.com", "ben@example.com", "carl@example.com"]) {
      await shareProgram(owner, program.id, email, "TRAINEE").expect(201);
    }
    expect((await profile(ben)).coach).toEqual({ activeTrainees: 3 });
    // The trainee is no coach.
    expect((await profile(ben, "ana")).coach).toBeNull();
    await setUser("carl@example.com", { deletedAt: new Date() });
    expect((await profile(ben)).coach).toEqual({ activeTrainees: 2 });
    await prisma.programShare.updateMany({ data: { revokedAt: new Date(), endReason: "COACH_ENDED" } });
    expect((await profile(ben)).coach).toBeNull();
  });

  it("features the 6 most copied programs, and null when switched off", async () => {
    const { ben } = await users();
    await programs(OWNER, Array.from({ length: 8 }, (_, i) => ({ name: `P${i}`, copies: i })));
    await programs("ana@example.com", [{ name: "Another's", copies: 9 }]);
    const seen = await profile(ben);
    expect(seen.publicPrograms).toBe(8);
    expect(seen.featured!.map((p) => p.name)).toEqual(["P7", "P6", "P5", "P4", "P3", "P2"]);
    expect(seen.featured![0]).not.toHaveProperty("author");
    await setUser(OWNER, { featurePrograms: false });
    expect(await profile(ben)).toMatchObject({ featured: null, publicPrograms: 8 });
  });

  it("answers the same for a deleted account and an unknown handle", async () => {
    const { ben } = await users();
    await setUser(OWNER, { deletedAt: new Date() });
    const [deleted, unknown] = [await ben.get("/api/profiles/owner").expect(404), await ben.get("/api/profiles/nobody").expect(404)];
    expect(deleted.body).toEqual(unknown.body);
    expect(deleted.body.message).toBe("Profile not found.");
  });

  it("holds no email, phone or private program", async () => {
    const { ben } = await users();
    await setUser(OWNER, { phone: "+15550001111" });
    await programs(OWNER, [{ name: "Open" }, { name: "Secret plan", private: true }]);
    const text = JSON.stringify(await profile(ben));
    expect(text).toContain("Open");
    for (const hidden of ["example.com", "5550001111", "Secret plan"]) expect(text).not.toContain(hidden);
  });
});

describe("GET /hub/programs?by=", () => {
  const hub = async (agent: Agent, query: Record<string, string>) =>
    (await agent.get("/api/hub/programs").query(query).expect(200)).body as HubProgramList;

  it("keeps only that author's programs, with the total of all, beside the search", async () => {
    const { ben } = await users();
    await programs(OWNER, [{ name: "Peak" }, { name: "Base" }, { name: "Hidden", private: true }]);
    await programs("ana@example.com", [{ name: "Peak too" }]);
    const list = await hub(ben, { by: "Owner", sort: "name" });
    expect(list).toMatchObject({ total: 3, matching: 2 });
    expect(list.programs.map((p) => p.name)).toEqual(["Base", "Peak"]);
    expect((await hub(ben, { by: "owner", q: "peak" })).matching).toBe(1);
  });

  it("finds nothing for an unknown or deleted author", async () => {
    const { ben } = await users();
    await programs(OWNER, [{ name: "Peak" }]);
    await setUser(OWNER, { deletedAt: new Date() });
    expect(await hub(ben, { by: "owner" })).toMatchObject({ total: 1, matching: 0, programs: [] });
    expect(await hub(ben, { by: "nobody" })).toMatchObject({ total: 1, matching: 0, programs: [] });
  });
});
