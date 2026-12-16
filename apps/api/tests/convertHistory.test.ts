import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { appendHistory } from "../src/modules/history/service";
import { appendConversionEntries } from "../src/modules/programs/service";
import { close, createProgram, loggedIn, prisma, reset } from "./helpers";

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
});
