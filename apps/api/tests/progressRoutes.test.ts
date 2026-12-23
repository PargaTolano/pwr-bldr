import type { ProgramContent } from "@pwr-bldr/shared";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  BENCH,
  close,
  feedback,
  getProgram,
  loggedIn,
  prisma,
  reset,
  savedProgram,
  seedExercises,
  setIds,
  users,
  app,
} from "./helpers";
import request from "supertest";
import { randomUUID } from "node:crypto";

beforeEach(async () => {
  await reset();
  await seedExercises();
});
afterAll(close);

const query = (over: Record<string, string> = {}) =>
  new URLSearchParams({
    exerciseId: "00000000-0000-4000-8000-0000000000a1",
    granularity: "week",
    from: "2026-12-01",
    to: "2026-12-20",
    timeZone: "UTC",
    ...over,
  }).toString();

/** Completes the first `count` sets of a program, then backdates them to the given instants. */
async function complete(agent: Awaited<ReturnType<typeof loggedIn>>, program: ProgramContent, dates: string[]) {
  const ids = setIds(program);
  for (const [index, date] of dates.entries()) {
    const current = await getProgram(agent, program.id);
    await feedback(agent, program.id, ids[index]!, { version: current.version, status: "COMPLETED" }).expect(200);
    await prisma.exerciseSet.update({ where: { id: ids[index]! }, data: { performedAt: new Date(date) } });
  }
}

describe("GET /progress/exercises and /progress", () => {
  it("lists only exercises with performed sets, with their metrics", async () => {
    const { owner } = await users();
    const { program } = await savedProgram(owner);
    const before = await owner.get("/api/progress/exercises").expect(200);
    expect(before.body.exercises).toEqual([]);
    await complete(owner, program, ["2026-12-02T10:00:00Z"]);
    const res = await owner.get("/api/progress/exercises").expect(200);
    expect(res.body.exercises).toEqual([
      { exerciseId: "00000000-0000-4000-8000-0000000000a1", name: "Barbell Squat", metrics: ["volume", "topSet", "reps"] },
    ]);
  });

  it("combines two programs", async () => {
    const { owner } = await users();
    const a = (await savedProgram(owner, "A")).program;
    const b = (await savedProgram(owner, "B")).program;
    await complete(owner, a, ["2026-12-02T10:00:00Z", "2026-12-03T10:00:00Z"]);
    await complete(owner, b, ["2026-12-09T10:00:00Z"]);
    const res = await owner.get(`/api/progress?${query()}`).expect(200);
    expect(res.body.summary).toMatchObject({ sessions: 3, completed: 3, performed: 3 });
    expect(res.body.periods.map((p: { start: string }) => p.start)).toEqual(["2026-11-30", "2026-12-07", "2026-12-14"]);
    // 5×100, 3×110 then 5×100 again.
    expect(res.body.summary.volumeKg).toBe(500 + 330 + 500);
  });

  it("answers 404 for an exercise with nothing in scope", async () => {
    const { owner } = await users();
    await savedProgram(owner);
    const res = await owner.get(`/api/progress?${query({ exerciseId: BENCH })}`).expect(404);
    expect(res.body.message).toBe("Exercise not found.");
  });

  it("answers 400 for From >= To, a bad time zone and a window over 10 years", async () => {
    const owner = await loggedIn("o@example.com");
    const sameDay = await owner.get(`/api/progress?${query({ from: "2026-12-20" })}`).expect(400);
    expect(sameDay.body.fieldErrors.from).toContain("From must be before To");
    await owner.get(`/api/progress?${query({ timeZone: "Mars/Base" })}`).expect(400);
    await owner.get(`/api/progress?${query({ from: "2010-01-01" })}`).expect(400);
  });

  it("answers 401 without a session and has no write route", async () => {
    await request(app).get("/api/progress/exercises").expect(401);
    await request(app).get(`/api/progress?${query()}`).expect(401);
    const owner = await loggedIn("o2@example.com");
    for (const method of ["post", "put", "patch", "delete"] as const) {
      const res = await owner[method]("/api/progress");
      expect(res.status).toBeGreaterThanOrEqual(400);
    }
  });

  it("answers a year of daily training in under a second (performance check)", async () => {
    const { owner } = await users();
    const { program } = await savedProgram(owner);
    const blockExercise = await prisma.blockExercise.findFirstOrThrow({
      where: { block: { day: { week: { programId: program.id } } } },
      include: { block: { include: { columns: true } } },
    });
    const reps = blockExercise.block.columns.find((c) => c.type === "REPS")!.id;
    const weight = blockExercise.block.columns.find((c) => c.type === "WEIGHT")!.id;
    const start = Date.parse("2026-01-01T12:00:00Z");
    await prisma.exerciseSet.createMany({
      data: Array.from({ length: 365 * 4 }, (_, i) => ({
        id: randomUUID(),
        blockExerciseId: blockExercise.id,
        position: 100 + i,
        values: { [reps]: { value: 5 }, [weight]: { value: 100 + (i % 30) } },
        status: "COMPLETED" as const,
        performedAt: new Date(start + Math.floor(i / 4) * 86_400_000),
      })),
    });
    const began = performance.now();
    const res = await owner
      .get(`/api/progress?${query({ granularity: "day", from: "2026-01-01", to: "2026-12-31" })}`)
      .expect(200);
    expect(res.body.periods).toHaveLength(365);
    expect(performance.now() - began).toBeLessThan(1000);
  });
});
