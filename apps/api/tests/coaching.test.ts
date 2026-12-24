import type { ProgramContent } from "@pwr-bldr/shared";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  JSON_TYPE,
  close,
  getProgram,
  prisma,
  reset,
  save,
  savedProgram,
  seedExercises,
  setIds,
  shareProgram,
  users,
} from "./helpers";

beforeEach(async () => {
  await reset();
  await seedExercises();
});
afterAll(close);

const allIds = (program: Awaited<ReturnType<typeof getProgram>>) =>
  program.weeks.flatMap((w) => [
    w.id,
    ...w.days.flatMap((d) => [
      d.id,
      ...d.blocks.flatMap((b) => [
        b.id,
        ...b.columns.map((c) => c.clientId),
        ...b.exercises.flatMap((e) => [e.id, ...e.sets.map((s) => s.id)]),
      ]),
    ]),
  ]);

async function coached() {
  const { owner, ana, ben } = await users();
  const { program, ids } = await savedProgram(owner);
  const block = program.weeks[0]!.days[0]!.blocks[0]!;
  block.columns[0]!.feedbackable = true;
  program.oneRepMaxes = [{ exerciseId: block.exercises[0]!.exerciseId, value: 150 }];
  const original = (await save(owner, program).expect(200)).body as ProgramContent;
  const res = await shareProgram(owner, original.id, "ana@example.com", "TRAINEE").expect(201);
  return { owner, ana, ben, original, ids, copyId: res.body.coachedCopyId as string, shareId: res.body.share.id };
}

describe("coached copies (R-02)", () => {
  it("is an independent copy owned by the coach with feedback reset", async () => {
    const { owner, ana, original, copyId } = await coached();
    const copy = await getProgram(owner, copyId);
    expect(copy.access).toEqual({ role: "OWNER", coach: "owner@example.com", trainee: "ana@example.com", canCopy: true });
    const ids = new Set(allIds(original));
    for (const id of allIds(copy)) expect(ids.has(id)).toBe(false);
    expect(copy.oneRepMaxes.map((o) => o.value)).toEqual([150]);
    const [a, b] = [original, copy].map((p) => p.weeks[0]!.days[0]!.blocks[0]!);
    expect(b!.columns.map((c) => [c.name, c.feedbackable])).toEqual(a!.columns.map((c) => [c.name, c.feedbackable]));
    // Compare values by column name: the copy's column ids are new.
    const byName = (blockOf: typeof a) =>
      blockOf!.exercises[0]!.sets.map((s) =>
        Object.fromEntries(
          Object.entries(s.values).map(([id, cell]) => [blockOf!.columns.find((c) => c.clientId === id)!.name, cell]),
        ),
      );
    expect(byName(b)).toEqual(byName(a));
    for (const set of b!.exercises[0]!.sets) expect(set).toMatchObject({ status: "PENDING", notes: "", performed: {} });
    const stored = await prisma.program.findUniqueOrThrow({ where: { id: copyId } });
    expect(stored.copiedFromId).toBe(original.id);
    const history = await prisma.programHistory.findMany({ where: { programId: copyId } });
    expect(history.map((h) => h.ownerId)).toEqual([stored.ownerId]);
    expect((await getProgram(ana, copyId)).access.role).toBe("TRAINEE");
  });

  it("never propagates changes either way (SC-008)", async () => {
    const { owner, original, copyId } = await coached();
    const renamed = { ...original, name: "Renamed original" };
    await save(owner, renamed).expect(200);
    const copy = await getProgram(owner, copyId);
    expect(copy.name).toBe("Block A");
    await save(owner, { ...copy, name: "Renamed copy" }).expect(200);
    expect((await getProgram(owner, original.id)).name).toBe("Renamed original");
  });
});

describe("ending coaching (R-09, FR-013a)", () => {
  it("gives the copy to the trainee in one step, keeping history", async () => {
    const { owner, ana, copyId, shareId } = await coached();
    const before = await prisma.program.findUniqueOrThrow({ where: { id: copyId } });
    const res = await owner.delete(`/api/programs/${copyId}/shares/${shareId}`).set(JSON_TYPE).expect(200);
    expect(res.body).toEqual({ newOwnerEmail: "ana@example.com" });

    const after = await prisma.program.findUniqueOrThrow({ where: { id: copyId } });
    const anaId = (await prisma.user.findUniqueOrThrow({ where: { email: "ana@example.com" } })).id;
    expect(after.ownerId).toBe(anaId);
    expect(after.version).toBe(before.version + 1);
    expect(after.editVersion).toBe(before.editVersion + 1);
    const share = await prisma.programShare.findUniqueOrThrow({ where: { id: shareId } });
    expect(share.revokedAt).not.toBeNull();

    const history = await prisma.programHistory.findMany({
      where: { programId: copyId },
      orderBy: { sequence: "asc" },
    });
    expect(history).toHaveLength(2);
    expect(history[1]!.ownerId).toBe(anaId);
    expect(history[1]!.snapshot).toEqual(history[0]!.snapshot);
    await ana.get(`/api/programs/${copyId}/history/verify`).expect(200, { valid: true, entries: 2 });

    await owner.get(`/api/programs/${copyId}`).expect(404);
    const copy = await getProgram(ana, copyId);
    expect(copy.access.role).toBe("OWNER");
    await save(ana, copy).expect(200);
  });

  it("changes nothing when a step fails (SC-009)", async () => {
    const { owner, copyId, shareId } = await coached();
    const history = await import("../src/modules/history/service");
    const spy = vi.spyOn(history, "appendHistory").mockRejectedValueOnce(new Error("boom"));
    await owner.delete(`/api/programs/${copyId}/shares/${shareId}`).set(JSON_TYPE).expect(500);
    spy.mockRestore();
    const program = await prisma.program.findUniqueOrThrow({ where: { id: copyId } });
    expect(program.ownerId).toBe((await prisma.user.findUniqueOrThrow({ where: { email: "owner@example.com" } })).id);
    expect((await prisma.programShare.findUniqueOrThrow({ where: { id: shareId } })).revokedAt).toBeNull();
    await owner.get(`/api/programs/${copyId}`).expect(200);
    void setIds;
  });
});
