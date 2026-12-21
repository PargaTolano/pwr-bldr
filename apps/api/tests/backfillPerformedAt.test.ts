import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { backfillPerformedAt, performedMoments } from "../src/modules/programs/service";
import { close, feedback, prisma, reset, savedProgram, seedExercises, setIds, users } from "./helpers";

beforeEach(async () => {
  await reset();
  await seedExercises();
});
afterAll(close);

const dates = (programId: string) =>
  prisma.exerciseSet.findMany({
    where: { blockExercise: { block: { day: { week: { programId } } } } },
    select: { id: true, status: true, performedAt: true },
  });

const history = (programId: string) =>
  prisma.programHistory.findMany({ where: { programId }, orderBy: { sequence: "asc" } });

describe("backfillPerformedAt (007 research R3)", () => {
  it("dates a performed set from the history entry of its last move into Completed or Attempted", async () => {
    const { owner } = await users();
    const { program } = await savedProgram(owner);
    const [first, second] = setIds(program) as [string, string];
    const done = await feedback(owner, program.id, first, { version: program.version, status: "COMPLETED" }).expect(200);
    await feedback(owner, program.id, first, { version: done.body.version, status: "PENDING" }).expect(200);
    await feedback(owner, program.id, first, { version: done.body.version + 1, status: "ATTEMPTED" }).expect(200);

    // Simulate sets performed before feature 007: no stored date.
    await prisma.exerciseSet.updateMany({ where: {}, data: { performedAt: null } });
    const entries = await history(program.id);
    const expected = performedMoments(entries).get(first);
    expect(expected).toBeDefined();

    expect(await backfillPerformedAt()).toBeGreaterThan(0);
    const rows = await dates(program.id);
    expect(rows.find((row) => row.id === first)!.performedAt).toEqual(expected);
    // The last move into performed is the ATTEMPTED entry, not the first COMPLETED one.
    const lastInto = entries.findLast((entry) => JSON.stringify(entry.snapshot).includes(`"status":"ATTEMPTED"`));
    expect(expected).toEqual(lastInto!.createdAt);
    expect(rows.find((row) => row.id === second)!.performedAt).toBeNull();
  });

  it("leaves a performed set with no history entry undated", async () => {
    const { owner } = await users();
    const { program } = await savedProgram(owner);
    const [, second] = setIds(program) as [string, string];
    // Performed directly in the database, so no history entry records it.
    await prisma.exerciseSet.update({ where: { id: second }, data: { status: "COMPLETED", performedAt: null } });

    await backfillPerformedAt();
    expect((await dates(program.id)).find((row) => row.id === second)!.performedAt).toBeNull();
  });

  it("is idempotent and never changes history", async () => {
    const { owner } = await users();
    const { program } = await savedProgram(owner);
    const [first] = setIds(program) as [string];
    await feedback(owner, program.id, first, { version: program.version, status: "COMPLETED" }).expect(200);
    await prisma.exerciseSet.updateMany({ where: {}, data: { performedAt: null } });

    const historyBefore = await history(program.id);
    await backfillPerformedAt();
    const afterFirst = await dates(program.id);
    expect(await backfillPerformedAt()).toBe(0);
    expect(await dates(program.id)).toEqual(afterFirst);
    expect(await history(program.id)).toEqual(historyBefore);
  });
});

describe("performedMoments (007 research R3)", () => {
  const at = (minute: number) => new Date(Date.UTC(2026, 8, 28, 0, minute));
  const snapshot = (id: string, status: string) => ({
    weeks: [{ days: [{ blocks: [{ exercises: [{ sets: [{ id, status }] }] }] }] }],
  });

  it("uses the last Pending or absent to performed move, and ignores Completed to Attempted", () => {
    const moments = performedMoments([
      { createdAt: at(1), snapshot: snapshot("s", "PENDING") },
      { createdAt: at(2), snapshot: snapshot("s", "COMPLETED") },
      { createdAt: at(3), snapshot: snapshot("s", "ATTEMPTED") },
      { createdAt: at(4), snapshot: snapshot("s", "PENDING") },
      { createdAt: at(5), snapshot: snapshot("s", "COMPLETED") },
    ]);
    expect(moments.get("s")).toEqual(at(5));
  });

  it("treats a set first seen as performed as moved from Pending", () => {
    const moments = performedMoments([{ createdAt: at(7), snapshot: snapshot("new", "COMPLETED") }]);
    expect(moments.get("new")).toEqual(at(7));
  });
});
