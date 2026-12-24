import type { ProgramContent, ProgramStats } from "@pwr-bldr/shared";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  type Agent, close, createProgram, getProgram, loggedIn, prisma, publish, reset, save, shareProgram, users,
} from "./helpers";

beforeEach(reset);
afterAll(close);

const rate = (agent: Agent, id: string, stars: unknown) => agent.put(`/api/programs/${id}/rating`).send({ stars });
const unrate = (agent: Agent, id: string) =>
  agent.delete(`/api/programs/${id}/rating`).set("Content-Type", "application/json");
const stats = async (agent: Agent, id: string) => (await getProgram(agent, id)).stats as ProgramStats | null;

const published = async (owner: Agent) => (await publish(owner, (await createProgram(owner)).id)).id;

const setVisibility = async (agent: Agent, id: string, visibility: "PUBLIC" | "PRIVATE") => {
  const program = await getProgram(agent, id);
  return (
    await agent
      .put(`/api/programs/${id}/content`)
      .send({ baseVersion: program.editVersion, program, visibility })
      .expect(200)
  ).body as ProgramContent;
};

describe("rating a public program (FR-014, FR-015)", () => {
  it("rates, changes and removes, returning the new stats", async () => {
    const { owner, ana, ben } = await users();
    const id = await published(owner);
    expect(await stats(ben, id)).toEqual({ average: null, ratings: 0, copies: 0, myRating: null });

    expect((await rate(ben, id, 4).expect(200)).body).toEqual({ average: 4, ratings: 1, copies: 0, myRating: 4 });
    expect((await rate(ana, id, 5).expect(200)).body).toMatchObject({ average: 4.5, ratings: 2, myRating: 5 });
    expect((await rate(ben, id, 2).expect(200)).body).toMatchObject({ average: 3.5, ratings: 2, myRating: 2 });
    expect((await unrate(ben, id).expect(200)).body).toEqual({ average: 5, ratings: 1, copies: 0, myRating: null });
    // Removing what is not there changes nothing.
    expect((await unrate(ben, id).expect(200)).body).toMatchObject({ ratings: 1 });
    expect(await stats(owner, id)).toEqual({ average: 5, ratings: 1, copies: 0, myRating: null });
  });

  it("rounds the average to one decimal and records no history", async () => {
    const { owner, ana, ben } = await users();
    const id = await published(owner);
    const entries = await prisma.programHistory.count({ where: { programId: id } });
    await rate(ana, id, 5).expect(200);
    await rate(ben, id, 4).expect(200);
    await rate(await loggedIn("cleo@example.com"), id, 4).expect(200);
    expect((await stats(ben, id))!.average).toBe(4.3);
    expect(await prisma.programHistory.count({ where: { programId: id } })).toBe(entries);
  });

  it("keeps one rating per user, also with simultaneous requests", async () => {
    const { owner, ben } = await users();
    const id = await published(owner);
    const responses = await Promise.all([1, 2, 3, 4, 5].map((stars) => rate(ben, id, stars)));
    expect(responses.map((r) => r.status)).toEqual([200, 200, 200, 200, 200]);
    expect(await prisma.programRating.count({ where: { programId: id } })).toBe(1);
  });

  it.each([0, 6, 4.5, "4", null])("refuses %s stars", async (stars) => {
    const { owner, ben } = await users();
    await rate(ben, await published(owner), stars).expect(400);
  });

  it("is open to share recipients while public", async () => {
    const { owner, ana, ben } = await users();
    const id = await published(owner);
    await shareProgram(owner, id, "ana@example.com", "FULL").expect(201);
    await shareProgram(owner, id, "ben@example.com", "VIEW_COPY").expect(201);
    await rate(ana, id, 5).expect(200);
    await rate(ben, id, 3).expect(200);
    // A full-access save returns the stats of the one who saves.
    const theirs = await getProgram(ana, id);
    const saved = (await save(ana, { ...theirs, name: "Renamed" }).expect(200)).body as ProgramContent;
    expect(saved.stats).toEqual({ average: 4, ratings: 2, copies: 0, myRating: 5 });
  });

  it("is refused for the owner", async () => {
    const { owner } = await users();
    const id = await published(owner);
    await rate(owner, id, 5).expect(403);
    await unrate(owner, id).expect(403);
  });

  it("is refused on a private program, and hidden from those it does not belong to", async () => {
    const { owner, ana, ben } = await users();
    const { id } = await createProgram(owner);
    await shareProgram(owner, id, "ana@example.com", "FULL").expect(201);
    await rate(ana, id, 5).expect(403);
    await unrate(ana, id).expect(403);
    await rate(owner, id, 5).expect(403);
    await rate(ben, id, 5).expect(404);
    await rate(ben, "00000000-0000-4000-8000-000000000000", 5).expect(404);
  });
});

describe("while private (FR-015, FR-017)", () => {
  it("shows the stats to the owner only, and returns the ratings when public again", async () => {
    const { owner, ana, ben } = await users();
    const id = await published(owner);
    await rate(ben, id, 4).expect(200);
    await shareProgram(owner, id, "ana@example.com", "FULL").expect(201);

    expect((await setVisibility(owner, id, "PRIVATE")).stats).toMatchObject({ average: 4, ratings: 1 });
    expect(await stats(owner, id)).toMatchObject({ average: 4, ratings: 1 });
    expect(await stats(ana, id)).toBeNull();
    await ben.get(`/api/programs/${id}`).expect(404);

    await setVisibility(owner, id, "PUBLIC");
    expect(await stats(ana, id)).toMatchObject({ average: 4, ratings: 1 });
    expect(await stats(ben, id)).toMatchObject({ myRating: 4 });
  });
});

describe("the copy count (FR-016)", () => {
  it("counts copies by others, not the owner's own nor a trainee's", async () => {
    const { owner, ana, ben } = await users();
    const id = await published(owner);
    await owner.post(`/api/programs/${id}/copy`).set("Content-Type", "application/json").expect(201);
    await ben.post(`/api/programs/${id}/copy`).set("Content-Type", "application/json").expect(201);
    expect((await stats(owner, id))!.copies).toBe(1);

    // Coaching makes a copy of its own, which is not counted.
    const other = await createProgram(owner, "Coached");
    await save(owner, { ...other, description: "For a trainee" }).expect(200);
    await shareProgram(owner, other.id, "ana@example.com", "TRAINEE").expect(201);
    expect((await stats(owner, other.id))!.copies).toBe(0);
    expect((await ana.get("/api/programs").expect(200)).body).toHaveLength(1);
  });
});
