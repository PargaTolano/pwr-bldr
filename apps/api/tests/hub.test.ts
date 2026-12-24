import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import type { HubProgramList } from "@pwr-bldr/shared";
import { type Agent, close, loggedIn, prisma, reset, users } from "./helpers";

beforeEach(reset);
afterAll(close);

const idOf = async (email: string) => (await prisma.user.findUniqueOrThrow({ where: { email } })).id;
const hex = () => (randomUUID() + randomUUID()).replace(/-/g, "").slice(0, 64);

interface Seed {
  name: string;
  owner?: string;
  public?: boolean;
  deleted?: boolean;
  description?: string;
  tags?: string[];
  copies?: number;
  stars?: number[];
  /** Training days of each week; one rest day is added to every week. */
  weeks?: number[];
}

/** Programs, copies and ratings written directly: the Hub only reads. */
async function program(seed: Seed): Promise<string> {
  const ownerId = await idOf(seed.owner ?? "owner@example.com");
  const isPublic = seed.public ?? true;
  const { id } = await prisma.program.create({
    data: {
      ownerId,
      name: seed.name,
      unitSystem: "METRIC",
      description: seed.description ?? "",
      visibility: isPublic ? "PUBLIC" : "PRIVATE",
      planHash: isPublic ? hex() : null,
      deletedAt: seed.deleted ? new Date() : null,
      tags: { create: (seed.tags ?? []).map((name, position) => ({ name, key: name.toLowerCase(), position })) },
    },
  });
  if (seed.copies) {
    await prisma.program.createMany({
      data: Array.from({ length: seed.copies }, () => ({
        ownerId, name: "copy", unitSystem: "METRIC" as const, copiedFromId: id, copiedByOther: true,
      })),
    });
  }
  for (const [i, stars] of (seed.stars ?? []).entries()) {
    const rater = await prisma.user.upsert({
      where: { email: `rater${i}@example.com` },
      update: {},
      create: { email: `rater${i}@example.com`, handle: `rater${i}` },
    });
    await prisma.programRating.create({ data: { programId: id, userId: rater.id, stars } });
  }
  for (const [position, training] of (seed.weeks ?? []).entries()) {
    const week = await prisma.week.create({ data: { id: randomUUID(), programId: id, position } });
    await prisma.day.createMany({
      data: [
        ...Array.from({ length: training }, (_, i) => ({ id: randomUUID(), weekId: week.id, position: i, type: "TRAINING" as const })),
        { id: randomUUID(), weekId: week.id, position: training, type: "REST" as const },
      ],
    });
  }
  return id;
}

const hub = async (agent: Agent, query: Record<string, string | number> = {}) =>
  (await agent.get("/api/hub/programs").query(query).expect(200)).body as HubProgramList;
const names = (list: HubProgramList) => list.programs.map((p) => p.name);

describe("GET /hub/programs (009 US3)", () => {
  it("needs a session", async () => {
    const { default: request } = await import("supertest");
    const { app } = await import("./helpers");
    await request(app).get("/api/hub/programs").expect(401);
  });

  it("lists only public programs that are not deleted, the viewer's own included", async () => {
    const { owner, ben } = await users();
    await program({ name: "Mine", owner: "ben@example.com" });
    await program({ name: "Theirs" });
    await program({ name: "Private", public: false });
    await program({ name: "Deleted", deleted: true });
    const list = await hub(ben);
    expect(names(list).sort()).toEqual(["Mine", "Theirs"]);
    expect(list).toMatchObject({ total: 2, matching: 2 });
    expect((await hub(owner)).total).toBe(2);
  });

  it("gives the card values and nothing else", async () => {
    const { ben } = await users();
    const id = await program({
      name: "UL UFB", description: "Split", tags: ["Hypertrophy", "Upper/lower", "Intermediate"],
      copies: 3, stars: [5, 4, 4], weeks: [3, 4, 2],
    });
    const [card] = (await hub(ben)).programs;
    expect(card).toEqual({
      id, name: "UL UFB", description: "Split", tags: ["Hypertrophy", "Upper/lower", "Intermediate"],
      average: 4.3, copies: 3, weeks: 3, daysPerWeek: 4, author: { handle: "@owner", deleted: false },
    });
  });

  it("gives 0 days and no average without weeks and ratings", async () => {
    const { ben } = await users();
    await program({ name: "Empty" });
    expect((await hub(ben)).programs[0]).toMatchObject({ weeks: 0, daysPerWeek: 0, average: null, copies: 0, tags: [] });
  });

  it("marks deleted authors", async () => {
    const { ben } = await users();
    await program({ name: "Old" });
    await prisma.user.update({ where: { email: "owner@example.com" }, data: { deletedAt: new Date() } });
    expect((await hub(ben)).programs[0]!.author).toEqual({ handle: "@owner", deleted: true });
  });

  it("orders by popularity, stars and name", async () => {
    const { ben } = await users();
    await program({ name: "bravo", copies: 1, stars: [5] });
    await program({ name: "Alpha", copies: 1, stars: [3] });
    await program({ name: "Delta", copies: 2 });
    await program({ name: "Charlie", stars: [3] });
    await program({ name: "Echo" });
    expect(names(await hub(ben))).toEqual(["Delta", "Alpha", "bravo", "Charlie", "Echo"]);
    // Unrated last; ties by copies, then by name.
    expect(names(await hub(ben, { sort: "stars" }))).toEqual(["bravo", "Alpha", "Charlie", "Delta", "Echo"]);
    expect(names(await hub(ben, { sort: "name" }))).toEqual(["Alpha", "bravo", "Charlie", "Delta", "Echo"]);
    await ben.get("/api/hub/programs?sort=newest").expect(400);
  });

  it("searches the name only, ignoring case, with % and _ as plain text", async () => {
    const { ben } = await users();
    await program({ name: "Meet Peak" });
    await program({ name: "100% effort" });
    await program({ name: "a_b" });
    await program({ name: "axb", description: "peak" });
    expect(await hub(ben, { q: "PEAK" })).toMatchObject({ total: 4, matching: 1 });
    expect(names(await hub(ben, { q: "%" }))).toEqual(["100% effort"]);
    expect(names(await hub(ben, { q: "a_b" }))).toEqual(["a_b"]);
    expect((await hub(ben, { q: "\\" })).matching).toBe(0);
    await ben.get("/api/hub/programs").query({ q: "a".repeat(101) }).expect(400);
  });

  it("returns groups of 8 without repeats", async () => {
    const { ben } = await users();
    for (let i = 0; i < 19; i++) await program({ name: "Same name" });
    const pages = [await hub(ben), await hub(ben, { offset: 8 }), await hub(ben, { offset: 16 })];
    expect(pages.map((p) => p.programs.length)).toEqual([8, 8, 3]);
    expect(new Set(pages.flatMap((p) => p.programs.map((c) => c.id))).size).toBe(19);
    expect(await hub(ben, { offset: 40 })).toMatchObject({ total: 19, matching: 19, programs: [] });
  });

  it("exposes no email, 1RM or date", async () => {
    const { ben } = await users();
    await program({ name: "UL UFB", weeks: [1], stars: [4] });
    const text = JSON.stringify(await hub(ben));
    expect(text).not.toContain("example.com");
    expect(text).not.toMatch(/oneRepMax|createdAt|updatedAt|\d{4}-\d{2}-\d{2}T/);
  });

  it("answers within 1 s with 1,000 programs (SC-004)", async () => {
    const ben = await loggedIn("ben@example.com");
    const ownerId = await idOf("ben@example.com");
    await prisma.program.createMany({
      data: Array.from({ length: 1000 }, (_, i) => ({
        ownerId, name: `Program ${i}`, unitSystem: "METRIC" as const, visibility: "PUBLIC" as const, planHash: hex(),
      })),
    });
    for (const sort of ["popularity", "stars", "name"]) {
      const started = performance.now();
      expect((await hub(ben, { sort, q: "program" })).matching).toBe(1000);
      expect(performance.now() - started).toBeLessThan(1000);
    }
  });
});
