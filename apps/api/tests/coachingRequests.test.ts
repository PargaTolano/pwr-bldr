import type { PublicProfile, TraineesResponse } from "@pwr-bldr/shared";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as history from "../src/modules/history/service";
import {
  type Agent, app, close, getProgram, JSON_TYPE, prisma, reset, savedProgram, seedExercises, shareProgram, users,
} from "./helpers";

beforeEach(async () => {
  await reset();
  await seedExercises();
});
afterAll(close);

const accepting = (email = "owner@example.com", acceptTrainees = true) =>
  prisma.user.update({ where: { email }, data: { acceptTrainees } });
const ask = (agent: Agent, handle = "owner") => agent.post("/api/coaching/requests").send({ handle });
const answer = (agent: Agent, id: string, how: "accept" | "decline", body = {}) =>
  agent.post(`/api/coaching/requests/${id}/${how}`).send(body);
const cancel = (agent: Agent, id: string) => agent.delete(`/api/coaching/requests/${id}`).set(JSON_TYPE);
const viewer = async (agent: Agent, handle = "owner") =>
  ((await agent.get(`/api/profiles/${handle}`).expect(200)).body as PublicProfile).viewer;
const trainees = async (agent: Agent) =>
  (await agent.get("/api/coaching/trainees?today=2026-12-20&timeZone=UTC").expect(200)).body as TraineesResponse;
const status = async (id: string) => (await prisma.coachingRequest.findUniqueOrThrow({ where: { id } })).status;

async function pending() {
  const people = await users();
  await accepting();
  const id = (await ask(people.ana).expect(201)).body.id as string;
  return { ...people, id };
}

describe("asking for coaching (009 US9)", () => {
  it("needs a session", async () => {
    await request(app).post("/api/coaching/requests").send({ handle: "owner" }).expect(401);
  });

  it("is refused when switched off, to oneself, and for unknown and deleted people", async () => {
    const { owner, ana } = await users();
    expect(await viewer(ana)).toMatchObject({ canRequest: false, requestId: null });
    await ask(ana).expect(403);
    await accepting();
    expect((await viewer(ana)).canRequest).toBe(true);
    expect((await viewer(owner)).canRequest).toBe(false);
    await ask(owner).expect(403);
    await ask(ana, "nobody").expect(404);
    await prisma.user.update({ where: { email: "owner@example.com" }, data: { deletedAt: new Date() } });
    await ask(ana).expect(404);
  });

  it("is refused while already coached, and possible again afterwards", async () => {
    const { owner, ana } = await users();
    await accepting();
    const { program } = await savedProgram(owner);
    const { coachedCopyId } = (await shareProgram(owner, program.id, "ana@example.com", "TRAINEE").expect(201)).body;
    expect((await viewer(ana)).canRequest).toBe(false);
    await ask(ana).expect(403);
    await owner.post(`/api/programs/${coachedCopyId}/coaching/end`).set(JSON_TYPE).expect(200);
    expect((await viewer(ana)).canRequest).toBe(true);
    await ask(ana).expect(201);
  });

  it("keeps one pending request, also when sent twice at once", async () => {
    const { ana, ben } = await users();
    await accepting();
    const sent = await Promise.all([ask(ana), ask(ana, "OWNER")]);
    expect(sent.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(sent.find((r) => r.status === 409)!.body.code).toBe("REQUEST_PENDING");
    const id = sent.find((r) => r.status === 201)!.body.id;
    expect(await viewer(ana)).toMatchObject({ canRequest: false, requestId: id });
    expect((await viewer(ben)).requestId).toBeNull();
    await ask(ben).expect(201);
  });

  it("is cancelled by its sender only, and can be sent again", async () => {
    const { owner, ana, ben, id } = await pending();
    await cancel(ben, id).expect(404);
    await cancel(owner, id).expect(404);
    await cancel(ana, id).expect(204);
    expect(await status(id)).toBe("CANCELLED");
    await cancel(ana, id).expect(204);
    expect((await viewer(ana)).canRequest).toBe(true);
    expect((await trainees(owner)).requests).toEqual([]);
    await ask(ana).expect(201);
  });

  it("can still be cancelled after the coach stopped accepting trainees", async () => {
    const { ana, id } = await pending();
    await accepting("owner@example.com", false);
    expect(await viewer(ana)).toMatchObject({ canRequest: false, requestId: id });
    await cancel(ana, id).expect(204);
  });
});

describe("answering (009 FR-066, FR-067)", () => {
  it("lists pending requests, newest first, also without trainees and without deleted people", async () => {
    const { owner, ben, id } = await pending();
    const second = (await ask(ben).expect(201)).body.id;
    const list = await trainees(owner);
    expect(list).toMatchObject({ isCoach: false, trainees: [] });
    expect(list.requests).toEqual([
      { id: second, handle: "ben", createdAt: expect.any(String) },
      { id, handle: "ana", createdAt: expect.any(String) },
    ]);
    await prisma.user.update({ where: { email: "ben@example.com" }, data: { deletedAt: new Date() } });
    expect((await trainees(owner)).requests.map((r) => r.handle)).toEqual(["ana"]);
    const { program } = await savedProgram(owner);
    await answer(owner, second, "accept", { programId: program.id }).expect(404);
  });

  it("is for the coach only", async () => {
    const { owner, ana, ben, id } = await pending();
    const { program } = await savedProgram(ben);
    await answer(ana, id, "decline").expect(404);
    await answer(ben, id, "accept", { programId: program.id }).expect(404);
    await answer(owner, "nonsense", "decline").expect(404);
    expect(await status(id)).toBe("PENDING");
  });

  it("declines once, after which the person may ask again", async () => {
    const { owner, ana, id } = await pending();
    await answer(owner, id, "decline").expect(204);
    expect((await answer(owner, id, "decline").expect(409)).body.code).toBe("REQUEST_RESOLVED");
    expect((await cancel(ana, id).expect(409)).body.code).toBe("REQUEST_RESOLVED");
    await ask(ana).expect(201);
  });

  it("accepts by making the coached copy a trainee share makes", async () => {
    const { owner, ana, id } = await pending();
    const { program } = await savedProgram(owner);
    const { coachedCopyId } = (await answer(owner, id, "accept", { programId: program.id }).expect(200)).body;
    expect(coachedCopyId).not.toBe(program.id);
    expect((await getProgram(ana, coachedCopyId)).access.role).toBe("TRAINEE");
    expect(await status(id)).toBe("ACCEPTED");
    const list = await trainees(owner);
    expect(list).toMatchObject({ isCoach: true, requests: [] });
    expect(list.trainees.map((t) => t.handle)).toEqual(["ana"]);
    expect((await answer(owner, id, "accept", { programId: program.id }).expect(409)).body.code).toBe("REQUEST_RESOLVED");
    expect(await prisma.programShare.count()).toBe(1);
  });

  it("accepts only once when answered twice at once", async () => {
    const { owner, id } = await pending();
    const { program } = await savedProgram(owner);
    const sent = await Promise.all([1, 2].map(() => answer(owner, id, "accept", { programId: program.id })));
    expect(sent.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await prisma.programShare.count()).toBe(1);
  });

  it("changes nothing when the copy fails", async () => {
    const { owner, id } = await pending();
    const { program } = await savedProgram(owner);
    vi.spyOn(history, "appendHistory").mockRejectedValueOnce(new Error("boom"));
    await answer(owner, id, "accept", { programId: program.id }).expect(500);
    vi.restoreAllMocks();
    expect(await status(id)).toBe("PENDING");
    expect(await prisma.programShare.count()).toBe(0);
    expect(await prisma.program.count()).toBe(1);
  });

  it("takes only a program the coach owns and does not coach on", async () => {
    const { owner, ben, id } = await pending();
    const mine = (await savedProgram(owner)).program;
    const other = (await savedProgram(ben)).program;
    await answer(owner, id, "accept", {}).expect(400);
    await answer(owner, id, "accept", { programId: other.id }).expect(404);
    const { coachedCopyId } = (await shareProgram(owner, mine.id, "ben@example.com", "TRAINEE").expect(201)).body;
    const res = await answer(owner, id, "accept", { programId: coachedCopyId }).expect(409);
    expect(res.body.code).toBe("COACHING_ACTIVE");
    expect(await status(id)).toBe("PENDING");
  });

  it("is settled by a trainee share made in another way, and by no other share", async () => {
    const { owner, id } = await pending();
    const { program } = await savedProgram(owner);
    await shareProgram(owner, program.id, "ana@example.com", "VIEW_COPY").expect(201);
    expect(await status(id)).toBe("PENDING");
    await shareProgram(owner, program.id, "ana@example.com", "TRAINEE").expect(201);
    expect(await status(id)).toBe("ACCEPTED");
    expect((await trainees(owner)).requests).toEqual([]);
  });
});
