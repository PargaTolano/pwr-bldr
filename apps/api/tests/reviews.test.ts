import type { CoachReview, PublicProfile } from "@pwr-bldr/shared";
import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { type Agent, app, close, JSON_TYPE, prisma, reset, users } from "./helpers";

beforeEach(reset);
afterAll(close);

const DAY = 86_400_000;
const NOW = Date.now();
/** A moment `days` days before the test started, a minute earlier so that whole days are complete. */
const ago = (days: number) => new Date(NOW - days * DAY - 60_000);
const idOf = async (email: string) => (await prisma.user.findUniqueOrThrow({ where: { email } })).id;

/** Coaching of `email` by the owner that started and, if given, ended so many days ago. */
async function coached(email: string, from: number, to?: number, name = "Plan") {
  const [ownerId, recipientId] = [await idOf("owner@example.com"), await idOf(email)];
  const { id: programId } = await prisma.program.create({
    data: { ownerId: to === undefined ? ownerId : recipientId, name, unitSystem: "METRIC" },
  });
  return prisma.programShare.create({
    data: {
      programId, recipientId, sharedById: ownerId, level: "TRAINEE", createdAt: ago(from),
      ...(to !== undefined && { revokedAt: new Date(NOW - to * DAY), endReason: "TRAINEE_ENDED" }),
    },
  });
}

/** A new account's review, dated so many days ago. */
async function reviewed(n: number, stars: number, days: number, text = `Review ${n}`) {
  const email = `t${n}@example.com`;
  await prisma.user.create({ data: { id: randomUUID(), email, handle: `t${n}` } });
  const { programId } = await coached(email, 40);
  await prisma.coachReview.create({
    data: { coachId: await idOf("owner@example.com"), traineeId: await idOf(email), stars, text, programId, updatedAt: ago(days) },
  });
}

const review = (agent: Agent, body: object, handle = "owner") => agent.put(`/api/coaching/reviews/${handle}`).send(body);
const profile = async (agent: Agent, handle = "owner") =>
  (await agent.get(`/api/profiles/${handle}`).expect(200)).body as PublicProfile;
const rest = async (agent: Agent) =>
  (await agent.get("/api/coaching/reviews/owner").expect(200)).body.reviews as CoachReview[];

describe("who can review a coach (009 FR-059)", () => {
  it("needs a session", async () => {
    await request(app).get("/api/coaching/reviews/owner").expect(401);
    await request(app).put("/api/coaching/reviews/owner").send({ stars: 5, text: "" }).expect(401);
    await request(app).delete("/api/coaching/reviews/owner").set(JSON_TYPE).expect(401);
  });

  it("refuses 27 days and accepts 28", async () => {
    const { ana, ben } = await users();
    await coached("ana@example.com", 27);
    await coached("ben@example.com", 28);
    expect((await profile(ana)).viewer.canReview).toBe(false);
    await review(ana, { stars: 5, text: "" }).expect(403);
    expect((await profile(ben)).viewer.canReview).toBe(true);
    await review(ben, { stars: 5, text: "" }).expect(200);
  });

  it("adds separate periods, also after coaching ended", async () => {
    const { ana } = await users();
    await coached("ana@example.com", 100, 86);
    expect((await profile(ana)).viewer.canReview).toBe(false);
    await coached("ana@example.com", 50, 35);
    expect((await profile(ana)).viewer.canReview).toBe(true);
    await review(ana, { stars: 4, text: "" }).expect(200);
    expect((await profile(ana)).reviews!.first[0]!.coachedDays).toBe(29);
  });

  it("counts overlapping periods once", async () => {
    const { ana } = await users();
    await coached("ana@example.com", 20);
    await coached("ana@example.com", 25, 5);
    await review(ana, { stars: 4, text: "" }).expect(403);
  });

  it("refuses strangers and oneself, and does not know deleted or unknown coaches", async () => {
    const { owner, ana, ben } = await users();
    await coached("ana@example.com", 40);
    await review(ben, { stars: 1, text: "" }).expect(403);
    await review(owner, { stars: 5, text: "" }).expect(403);
    // Coaching goes one way: the coach does not review the trainee.
    await review(owner, { stars: 5, text: "" }, "ana").expect(403);
    await review(ana, { stars: 5, text: "" }, "nobody").expect(404);
    await prisma.user.update({ where: { email: "owner@example.com" }, data: { deletedAt: new Date() } });
    await review(ana, { stars: 5, text: "" }).expect(404);
    await ana.get("/api/coaching/reviews/owner").expect(404);
  });
});

describe("one review for each coach and trainee", () => {
  it("is written, edited and removed", async () => {
    const { ana } = await users();
    await coached("ana@example.com", 90, 40, "Old plan");
    await coached("ana@example.com", 30, undefined, "New plan");
    expect((await profile(ana)).viewer.reviewProgram).toBe("New plan");
    await review(ana, { stars: 3, text: "  Fine.  " }).expect(200);
    let seen = await profile(ana);
    expect(seen.viewer.review).toEqual({ stars: 3, text: "Fine." });
    expect(seen.reviews!.first).toEqual([
      expect.objectContaining({ handle: "@ana", pictureUrl: null, stars: 3, text: "Fine.", program: "New plan", coachedDays: 80 }),
    ]);
    await review(ana, { stars: 5, text: "" }).expect(200);
    seen = await profile(ana);
    expect(seen.reviews).toMatchObject({ count: 1, average: 5 });
    expect(seen.viewer.review).toEqual({ stars: 5, text: "" });
    await ana.delete("/api/coaching/reviews/owner").set(JSON_TYPE).expect(204);
    seen = await profile(ana);
    expect(seen.viewer).toMatchObject({ canReview: true, review: null });
    expect(seen.reviews).toMatchObject({ count: 0, average: null });
    // Again changes nothing.
    await ana.delete("/api/coaching/reviews/owner").set(JSON_TYPE).expect(204);
  });

  it("stays one when sent twice at once", async () => {
    const { ana } = await users();
    await coached("ana@example.com", 40);
    const sent = await Promise.all([review(ana, { stars: 3, text: "" }), review(ana, { stars: 4, text: "" })]);
    expect(sent.map((r) => r.status)).toEqual([200, 200]);
    expect(await prisma.coachReview.count()).toBe(1);
  });

  it.each([{ text: "x" }, { stars: 0, text: "" }, { stars: 6, text: "" }, { stars: 2.5, text: "" }, { stars: 4, text: "x".repeat(501) }])(
    "refuses %o",
    async (body) => {
      const { ana } = await users();
      await coached("ana@example.com", 40);
      await review(ana, body).expect(400);
      expect(await prisma.coachReview.count()).toBe(0);
    },
  );

  it("counts characters, not UTF-16 units", async () => {
    const { ana } = await users();
    await coached("ana@example.com", 40);
    await review(ana, { stars: 4, text: "🏋".repeat(500) }).expect(200);
  });
});

describe("the summary on the profile (009 FR-057)", () => {
  it("has the average, breakdown and 4 newest, and the rest on request", async () => {
    const { ben } = await users();
    for (const [i, stars] of [5, 5, 4, 2, 5, 1].entries()) await reviewed(i, stars, i);
    const { reviews } = await profile(ben);
    expect(reviews).toMatchObject({ average: 3.7, count: 6, breakdown: [3, 1, 0, 1, 1] });
    expect(reviews!.first.map((r) => r.handle)).toEqual(["@t0", "@t1", "@t2", "@t3"]);
    expect((await rest(ben)).map((r) => r.handle)).toEqual(["@t4", "@t5"]);
  });

  it("leaves out deleted authors", async () => {
    const { ben } = await users();
    await reviewed(1, 5, 1);
    await reviewed(2, 1, 2);
    await prisma.user.update({ where: { email: "t2@example.com" }, data: { deletedAt: new Date() } });
    const { reviews } = await profile(ben);
    expect(reviews).toMatchObject({ average: 5, count: 1, breakdown: [1, 0, 0, 0, 0] });
    expect(reviews!.first).toHaveLength(1);
  });

  it("sends nothing when switched off, and takes no review", async () => {
    const { ana } = await users();
    await coached("ana@example.com", 40);
    await review(ana, { stars: 5, text: "Secret words" }).expect(200);
    for (let i = 0; i < 5; i++) await reviewed(i, 5, i);
    await prisma.user.update({ where: { email: "owner@example.com" }, data: { showReviews: false } });
    const seen = await profile(ana);
    expect(seen.reviews).toBeNull();
    expect(seen.viewer).toMatchObject({ canReview: false, review: null });
    expect(await rest(ana)).toEqual([]);
    await review(ana, { stars: 4, text: "" }).expect(403);
  });

  it("is absent for someone with neither trainees nor reviews, and empty for a coach without reviews", async () => {
    const { ben } = await users();
    expect((await profile(ben)).reviews).toBeNull();
    await coached("ana@example.com", 1);
    expect((await profile(ben)).reviews).toEqual({ average: null, count: 0, breakdown: [0, 0, 0, 0, 0], first: [] });
  });
});
