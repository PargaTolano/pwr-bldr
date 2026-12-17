import { randomUUID } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { appendHistory } from "../src/modules/history/service";
import { appendConversionEntries } from "../src/modules/programs/service";
import { close, createProgram, fullBlock, loggedIn, prisma, reset, save, seedExercises, SQUAT, withBlock } from "./helpers";

beforeEach(reset);
afterAll(close);

const oldShape = {
  oneRepMaxes: [{ exerciseId: "Barbell_Squat", value: 100 }],
  weeks: [{ days: [{ blocks: [{ columns: [], rows: [] }] }] }],
};

describe("history conversion", () => {
  it("appends one entry per old-shape program, once", async () => {
    const agent = await loggedIn();
    const program = await createProgram(agent);
    const deleted = await createProgram(agent, "Deleted");
    const untouched = await createProgram(agent, "Empty");
    for (const { id } of [program, deleted]) {
      const { ownerId } = await prisma.program.findUniqueOrThrow({ where: { id } });
      await appendHistory(prisma, id, ownerId, oldShape);
    }
    await prisma.program.update({ where: { id: deleted.id }, data: { deletedAt: new Date() } });
    const before = await prisma.programHistory.findMany({ orderBy: { id: "asc" } });

    expect(await appendConversionEntries()).toBe(2);
    expect(await appendConversionEntries()).toBe(0);

    const after = await prisma.program.findUniqueOrThrow({ where: { id: program.id } });
    expect(after.version).toBe(2);
    expect(after.updatedAt.toISOString()).toBe(program.updatedAt);
    expect((await prisma.program.findUniqueOrThrow({ where: { id: untouched.id } })).version).toBe(1);
    expect(await prisma.programHistory.count({ where: { programId: deleted.id } })).toBe(3);
    expect((await agent.get(`/api/programs/${program.id}/history/verify`)).body).toEqual({ valid: true, entries: 3 });
    const kept = await prisma.programHistory.findMany({ where: { id: { in: before.map((e) => e.id) } }, orderBy: { id: "asc" } });
    expect(kept).toEqual(before);
  });

  it("recalculates linked sets once and records it", async () => {
    await seedExercises();
    const agent = await loggedIn();
    const { ids, block } = fullBlock();
    block.exercises = [{ id: randomUUID(), exerciseId: SQUAT, sets: [{ id: randomUUID(), values: { [ids.pct]: { value: 80, source: "manual" } } }] }];
    const program = await createProgram(agent);
    const content = { ...withBlock(program, block), oneRepMaxes: [{ exerciseId: SQUAT, value: 100 }] };
    const saved = (await save(agent, content).expect(200)).body;
    expect(await appendConversionEntries()).toBe(0);

    // Data as an unbound block stored it: both values typed by hand, no RPE value.
    const stored = await prisma.exerciseSet.findFirstOrThrow();
    await prisma.exerciseSet.update({
      where: { id: stored.id },
      data: { values: { [ids.pct]: { value: 80 }, [ids.weight]: { value: 90, source: "manual" } } },
    });
    const last = await prisma.programHistory.findFirstOrThrow({ orderBy: { sequence: "desc" } });
    const snapshot = structuredClone(last.snapshot) as any;
    snapshot.weeks[0].days[0].blocks[0].exercises[0].sets[0].values = {
      [ids.pct]: { value: 80 },
      [ids.weight]: { value: 90, source: "manual" },
    };
    const { ownerId } = await prisma.program.findUniqueOrThrow({ where: { id: program.id } });
    await appendHistory(prisma, program.id, ownerId, snapshot);
    const before = await prisma.programHistory.findMany({ orderBy: { sequence: "asc" } });

    expect(await appendConversionEntries()).toBe(1);
    expect(await appendConversionEntries()).toBe(0);

    const after = (await agent.get(`/api/programs/${program.id}`)).body;
    const values = after.weeks[0].days[0].blocks[0].exercises[0].sets[0].values;
    expect(values[ids.weight]).toEqual({ value: 80, source: "computed" });
    expect(values[ids.rpe]).toBeUndefined();
    expect(after.version).toBe(saved.version + 1);
    expect(after.updatedAt).toBe(saved.updatedAt);
    expect((await agent.get(`/api/programs/${program.id}/history/verify`)).body).toMatchObject({ valid: true });
    const all = await prisma.programHistory.findMany({ orderBy: { sequence: "asc" } });
    expect(all.slice(0, before.length)).toEqual(before);
  });
});
