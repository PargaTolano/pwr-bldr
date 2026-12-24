import { afterAll, beforeEach, describe, expect, it } from "vitest";
import request from "supertest";
import { endCoachingForDeletedAccount } from "../src/modules/coaching/service";
import {
  type Agent,
  app,
  close,
  feedback,
  getProgram,
  loggedIn,
  prisma,
  reset,
  savedProgram,
  seedExercises,
  setIds,
  shareProgram,
} from "./helpers";

beforeEach(async () => {
  await reset();
  await seedExercises();
});
afterAll(close);

const SQUAT = "00000000-0000-4000-8000-0000000000a1";
const TODAY = "2026-12-16"; // a Wednesday; its week starts Monday Dec 14
const tz = "UTC";
const idOf = async (email: string) =>
  (await prisma.user.findUniqueOrThrow({ where: { email }, select: { id: true } })).id;

/** The coach shares a fresh program with a trainee at trainee level; returns the coached copy. */
async function coach(coachAgent: Agent, trainee: string, name = `Plan for ${trainee}`) {
  const { program } = await savedProgram(coachAgent, name);
  const res = await shareProgram(coachAgent, program.id, trainee, "TRAINEE").expect(201);
  return res.body.coachedCopyId as string;
}

/** Completes (or attempts) a set of a coached copy as the trainee, then backdates it. */
async function perform(owner: Agent, programId: string, index: number, at: string, status = "COMPLETED") {
  const program = await getProgram(owner, programId);
  const setId = setIds(program)[index]!;
  await feedback(owner, programId, setId, { version: program.version, status }).expect(200);
  await prisma.exerciseSet.update({ where: { id: setId }, data: { performedAt: new Date(at) } });
}

const trainees = (agent: Agent, today = TODAY) =>
  agent.get(`/api/coaching/trainees?today=${today}&timeZone=${tz}`);

describe("GET /coaching/trainees", () => {
  it("lists each trainee once with every program, ordered by last session, nulls last, ties by handle", async () => {
    const boss = await loggedIn("boss@example.com");
    await loggedIn("zed@example.com");
    await loggedIn("amy@example.com");
    await loggedIn("kim@example.com");
    const zed1 = await coach(boss, "zed@example.com", "Zed one");
    await coach(boss, "zed@example.com", "Zed two");
    const amy = await coach(boss, "amy@example.com");
    await coach(boss, "kim@example.com");
    await perform(boss, zed1, 0, "2026-12-10T09:00:00Z");
    await perform(boss, amy, 0, "2026-12-15T18:12:00Z");

    const res = await trainees(boss).expect(200);
    expect(res.body.isCoach).toBe(true);
    expect(res.body.trainees.map((t: { handle: string }) => t.handle)).toEqual(["@amy", "@zed", "@kim"]);
    const zed = res.body.trainees[1];
    expect(zed.programs.map((p: { name: string }) => p.name).sort()).toEqual(["Zed one", "Zed two"]);
    expect(zed.lastSessionAt).toBe("2026-12-10T09:00:00.000Z");
    expect(res.body.trainees[2].lastSessionAt).toBeNull();
  });

  it("flags this week, inactive and the 28-day completion rate", async () => {
    const boss = await loggedIn("boss@example.com");
    for (const email of ["amy@example.com", "bob@example.com", "cat@example.com"]) await loggedIn(email);
    const amy = await coach(boss, "amy@example.com");
    const bob = await coach(boss, "bob@example.com");
    await coach(boss, "cat@example.com");
    await perform(boss, amy, 0, "2026-12-15T10:00:00Z"); // this week, completed
    await perform(boss, amy, 1, "2026-12-01T10:00:00Z", "ATTEMPTED"); // in 28 days, attempted
    await perform(boss, bob, 0, "2026-12-01T10:00:00Z"); // 15 days back: inactive
    const res = await trainees(boss).expect(200);
    const by = Object.fromEntries(res.body.trainees.map((t: { handle: string }) => [t.handle, t]));
    expect(by["@amy"]).toMatchObject({ trainedThisWeek: true, inactive: false, completionRate: 50 });
    expect(by["@bob"]).toMatchObject({ trainedThisWeek: false, inactive: true, completionRate: null });
    expect(by["@cat"]).toMatchObject({ trainedThisWeek: false, inactive: true, completionRate: null });
    expect(res.body.counts).toEqual({ all: 3, thisWeek: 1, inactive: 2 });
  });

  it("starts the week on Monday and ends it at today (Monday and Sunday)", async () => {
    const boss = await loggedIn("boss@example.com");
    await loggedIn("amy@example.com");
    const amy = await coach(boss, "amy@example.com");
    await perform(boss, amy, 0, "2026-12-14T08:00:00Z"); // Monday
    const monday = (await trainees(boss, "2026-12-14").expect(200)).body.trainees[0];
    expect(monday.trainedThisWeek).toBe(true);
    const sunday = (await trainees(boss, "2026-12-20").expect(200)).body.trainees[0];
    expect(sunday.trainedThisWeek).toBe(true);
    const nextMonday = (await trainees(boss, "2026-12-21").expect(200)).body.trainees[0];
    expect(nextMonday.trainedThisWeek).toBe(false);
  });

  it("counts only sets in the coach's programs", async () => {
    const boss = await loggedIn("boss@example.com");
    const amyAgent = await loggedIn("amy@example.com");
    await coach(boss, "amy@example.com");
    const { program } = await savedProgram(amyAgent, "Amy's own");
    await perform(amyAgent, program.id, 0, "2026-12-15T10:00:00Z");
    const t = (await trainees(boss).expect(200)).body.trainees[0];
    expect(t).toMatchObject({ lastSessionAt: null, inactive: true });
  });

  it("still lists a logically deleted trainee, marked deleted", async () => {
    const boss = await loggedIn("boss@example.com");
    await loggedIn("amy@example.com");
    await coach(boss, "amy@example.com");
    await prisma.user.update({ where: { email: "amy@example.com" }, data: { deletedAt: new Date() } });
    const t = (await trainees(boss).expect(200)).body.trainees[0];
    expect(t).toMatchObject({ handle: "@amy", deleted: true });
  });

  it("keeps a trainee whose deleted account ended coaching, with the copy (009 FR-037)", async () => {
    const boss = await loggedIn("boss@example.com");
    await loggedIn("amy@example.com");
    const copy = await coach(boss, "amy@example.com");
    const amy = await idOf("amy@example.com");
    await perform(boss, copy, 0, "2026-12-15T10:00:00Z");
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: amy }, data: { deletedAt: new Date() } });
      await endCoachingForDeletedAccount(tx, amy);
    });

    const res = await trainees(boss).expect(200);
    expect(res.body.isCoach).toBe(true);
    expect(res.body.trainees).toMatchObject([{ handle: "@amy", deleted: true, programs: [{ id: copy }] }]);
    const list = await boss.get(`/api/coaching/trainees/${amy}/progress/exercises`).expect(200);
    expect(list.body.trainee.deleted).toBe(true);
    expect(list.body.exercises).toHaveLength(1);
  });

  it("gives a non-coach isCoach false and an empty list; 401 without a session; 400 on bad input", async () => {
    const other = await loggedIn("other@example.com");
    expect((await trainees(other).expect(200)).body).toEqual({
      isCoach: false,
      counts: { all: 0, thisWeek: 0, inactive: 0 },
      trainees: [],
    });
    await trainees(request.agent(app) as unknown as Agent).expect(401);
    await other.get("/api/coaching/trainees?today=nope&timeZone=UTC").expect(400);
  });
});

describe("GET /coaching/trainees/:traineeId/progress", () => {
  const query = (over: Record<string, string> = {}) =>
    new URLSearchParams({
      exerciseId: SQUAT,
      granularity: "week",
      from: "2026-12-01",
      to: "2026-12-20",
      timeZone: tz,
      ...over,
    }).toString();

  it("counts only the coached programs and includes the trainee", async () => {
    const boss = await loggedIn("boss@example.com");
    const amyAgent = await loggedIn("amy@example.com");
    const copy = await coach(boss, "amy@example.com");
    await perform(boss, copy, 0, "2026-12-02T10:00:00Z");
    const own = (await savedProgram(amyAgent, "Amy's own")).program;
    await perform(amyAgent, own.id, 0, "2026-12-03T10:00:00Z");
    const amy = await idOf("amy@example.com");

    const list = await boss.get(`/api/coaching/trainees/${amy}/progress/exercises`).expect(200);
    expect(list.body.trainee).toMatchObject({ handle: "@amy", email: "amy@example.com", deleted: false });
    expect(list.body.exercises).toHaveLength(1);
    const res = await boss.get(`/api/coaching/trainees/${amy}/progress?${query()}`).expect(200);
    expect(res.body.summary).toMatchObject({ completed: 1, performed: 1, sessions: 1 });
    expect(res.body.trainee.deleted).toBe(false);
  });

  it("answers 404 'Trainee not found.' to a non-coach, another coach and an unknown id", async () => {
    const boss = await loggedIn("boss@example.com");
    const rival = await loggedIn("rival@example.com");
    const amyAgent = await loggedIn("amy@example.com");
    await coach(boss, "amy@example.com");
    const amy = await idOf("amy@example.com");
    for (const agent of [rival, amyAgent]) {
      for (const path of ["progress/exercises", `progress?${query()}`]) {
        const res = await agent.get(`/api/coaching/trainees/${amy}/${path}`).expect(404);
        expect(res.body.message).toBe("Trainee not found.");
      }
    }
    const unknown = "00000000-0000-4000-8000-00000000ffff";
    await boss.get(`/api/coaching/trainees/${unknown}/progress/exercises`).expect(404);
    await boss.get(`/api/coaching/trainees/not-a-uuid/progress/exercises`).expect(404);
  });

  it("answers 404 after the share is revoked (SC-007)", async () => {
    const boss = await loggedIn("boss@example.com");
    await loggedIn("amy@example.com");
    const copy = await coach(boss, "amy@example.com");
    const amy = await idOf("amy@example.com");
    await boss.get(`/api/coaching/trainees/${amy}/progress/exercises`).expect(200);
    await prisma.programShare.updateMany({ where: { programId: copy }, data: { revokedAt: new Date() } });
    await boss.get(`/api/coaching/trainees/${amy}/progress/exercises`).expect(404);
  });

  it("marks a deleted trainee", async () => {
    const boss = await loggedIn("boss@example.com");
    await loggedIn("amy@example.com");
    await coach(boss, "amy@example.com");
    await prisma.user.update({ where: { email: "amy@example.com" }, data: { deletedAt: new Date() } });
    const amy = await idOf("amy@example.com");
    const res = await boss.get(`/api/coaching/trainees/${amy}/progress/exercises`).expect(200);
    expect(res.body.trainee.deleted).toBe(true);
  });
});
