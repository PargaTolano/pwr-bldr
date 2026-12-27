import { createHash } from "node:crypto";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { canonicalJson } from "../src/lib/hash/canonicalJson";
import { rehashHistory } from "../src/modules/history/service";
import {
  type Agent, close, createProgram, historyIsValid, prisma, reset, savedProgram, seedExercises, shareProgram, users,
} from "./helpers";

beforeEach(async () => {
  await reset();
  await seedExercises();
  await prisma.upgradeStep.deleteMany();
});
afterAll(close);

const entries = () => prisma.programHistory.findMany({ orderBy: [{ programId: "asc" }, { sequence: "asc" }] });
const steps = () => prisma.upgradeStep.findMany({ select: { name: true } });

/** Puts every history back to how versions before migration 0009 hashed it. */
async function hashTheOldWay() {
  let previous = { programId: "", hash: "" };
  for (const { id, programId, snapshot: content, ownerId } of await entries()) {
    const prevHash: string | null = previous.programId === programId ? previous.hash : null;
    const hash: string = createHash("sha256").update(canonicalJson({ content, ownerId, prevHash })).digest("hex");
    await prisma.programHistory.update({ where: { id }, data: { hash, prevHash } });
    previous = { programId, hash };
  }
}

/** A program with two entries, a copy whose owner changed, and a deleted program, all hashed the old way. */
async function oldHistories(owner: Agent, ana: Agent) {
  const { program } = await savedProgram(owner);
  const { coachedCopyId } = (await shareProgram(owner, program.id, "ana@example.com", "TRAINEE").expect(201)).body;
  await ana.post(`/api/programs/${coachedCopyId}/coaching/end`).set("Content-Type", "application/json").expect(200);
  const deleted = await createProgram(owner, "Deleted");
  await prisma.program.update({ where: { id: deleted.id }, data: { deletedAt: new Date() } });
  await hashTheOldWay();
  return { program: program.id, copy: coachedCopyId as string, deleted: deleted.id };
}

describe("one-time recalculation of history hashes (009 FR-013b, R-08)", () => {
  it("changes only the hashes, and every history passes its check", async () => {
    const { owner, ana } = await users();
    const ids = await oldHistories(owner, ana);
    const before = await entries();
    expect(await historyIsValid(owner, ids.program)).toBe(false);

    expect(await rehashHistory()).toBe(before.length);

    const after = await entries();
    const rest = (rows: typeof after) => rows.map(({ hash: _hash, prevHash: _prevHash, ...row }) => row);
    expect(rest(after)).toEqual(rest(before));
    expect(after.every((row, i) => row.hash !== before[i]!.hash)).toBe(true);
    await prisma.program.update({ where: { id: ids.deleted }, data: { deletedAt: null } });
    expect(await historyIsValid(owner, ids.program)).toBe(true);
    expect(await historyIsValid(ana, ids.copy)).toBe(true);
    expect(await historyIsValid(owner, ids.deleted)).toBe(true);
  });

  it("runs once", async () => {
    const { owner, ana } = await users();
    await oldHistories(owner, ana);
    await rehashHistory();
    const once = await entries();
    await createProgram(owner, "Later");
    expect(await rehashHistory()).toBeNull();
    expect(await entries()).toEqual(expect.arrayContaining(once));
    expect(await steps()).toEqual([{ name: "rehash-history" }]);
  });

  it.each(["snapshot", "prevHash", "sequence"] as const)("stops, changing nothing, if a history's %s was altered", async (field) => {
    const { owner, ana } = await users();
    const { program } = await oldHistories(owner, ana);
    const last = (await entries()).filter((row) => row.programId === program).at(-1)!;
    const altered = { snapshot: { name: "Altered" }, prevHash: "0".repeat(64), sequence: 9 }[field];
    await prisma.programHistory.update({ where: { id: last.id }, data: { [field]: altered } });
    const before = await entries();

    const entry = field === "sequence" ? 9 : last.sequence;
    await expect(rehashHistory()).rejects.toThrow(`program ${program} was altered at entry ${entry}`);

    expect(await entries()).toEqual(before);
    expect(await steps()).toEqual([]);
  });

  it("is done at once on a new installation", async () => {
    expect(await rehashHistory()).toBe(0);
    expect(await steps()).toEqual([{ name: "rehash-history" }]);
  });
});
