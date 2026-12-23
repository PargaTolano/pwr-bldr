import type { ProgramContent } from "@pwr-bldr/shared";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
  close,
  feedback,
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

const performedAt = async (setId: string) =>
  (await prisma.exerciseSet.findUniqueOrThrow({ where: { id: setId }, select: { performedAt: true } })).performedAt;

const rowsOf = (programId: string) =>
  prisma.exerciseSet.findMany({
    where: { blockExercise: { block: { day: { week: { programId } } } } },
    select: { performedAt: true },
  });

/** Owner edits one set's status through the content route (the owner path, research R1). */
async function ownerSetStatus(owner: Awaited<ReturnType<typeof users>>["owner"], programId: string, setId: string, status: string) {
  const program: ProgramContent = await getProgram(owner, programId);
  const set = program.weeks[0]!.days[0]!.blocks[0]!.exercises[0]!.sets.find((s) => s.id === setId)!;
  set.status = status as ProgramContent["weeks"][0]["days"][0]["blocks"][0]["exercises"][0]["sets"][0]["status"];
  // Status changes are sent as feedback changes, as the editor does (feedbackKey: setId:field).
  await save(owner, program, program.editVersion, { feedbackChanges: [`${setId}:status`] }).expect(200);
}

describe("performed date on the feedback path (007 FR-006)", () => {
  it("is set on Pending to Completed, kept between Completed and Attempted, cleared on Pending", async () => {
    const { owner } = await users();
    const { program } = await savedProgram(owner);
    const setId = setIds(program)[0]!;
    expect(await performedAt(setId)).toBeNull();

    const done = await feedback(owner, program.id, setId, { version: program.version, status: "COMPLETED" }).expect(200);
    const first = await performedAt(setId);
    expect(first).not.toBeNull();

    await feedback(owner, program.id, setId, { version: done.body.version, status: "ATTEMPTED" }).expect(200);
    expect(await performedAt(setId)).toEqual(first);

    const attempted = await getProgram(owner, program.id);
    await feedback(owner, program.id, setId, { version: attempted.version, status: "PENDING" }).expect(200);
    expect(await performedAt(setId)).toBeNull();
  });
});

describe("performed date on the owner path (007 FR-006)", () => {
  it("is set when the owner saves a set as performed, kept between performed statuses, cleared on Pending", async () => {
    const { owner } = await users();
    const { program } = await savedProgram(owner);
    const setId = setIds(program)[0]!;

    await ownerSetStatus(owner, program.id, setId, "COMPLETED");
    const first = await performedAt(setId);
    expect(first).not.toBeNull();

    await ownerSetStatus(owner, program.id, setId, "ATTEMPTED");
    expect(await performedAt(setId)).toEqual(first);

    await ownerSetStatus(owner, program.id, setId, "PENDING");
    expect(await performedAt(setId)).toBeNull();
  });
});

describe("copies and client input", () => {
  it("gives a coached copy no dates, even when the source sets were performed", async () => {
    const { owner, ana } = await users();
    const { program } = await savedProgram(owner);
    const setId = setIds(program)[0]!;
    await ownerSetStatus(owner, program.id, setId, "COMPLETED");
    expect(await performedAt(setId)).not.toBeNull();

    const res = await shareProgram(owner, program.id, "ana@example.com", "TRAINEE").expect(201);
    const copyRows = await rowsOf(res.body.coachedCopyId);
    expect(copyRows.length).toBeGreaterThan(0);
    expect(copyRows.every((row) => row.performedAt === null)).toBe(true);
    expect(ana).toBeDefined();
  });

  it("ignores a performed date sent by the client", async () => {
    const { owner } = await users();
    const { program } = await savedProgram(owner);
    const setId = setIds(program)[0]!;
    const edited: ProgramContent = await getProgram(owner, program.id);
    const set = edited.weeks[0]!.days[0]!.blocks[0]!.exercises[0]!.sets[0]!;
    set.status = "COMPLETED";
    Object.assign(set, { performedAt: "2000-01-01T00:00:00.000Z" });
    await save(owner, edited, edited.editVersion, { feedbackChanges: [`${setId}:status`] }).expect(200);

    const stored = await performedAt(setId);
    expect(stored).not.toBeNull();
    expect(stored!.getUTCFullYear()).not.toBe(2000);
  });

  it("never writes the date into history snapshots", async () => {
    const { owner } = await users();
    const { program } = await savedProgram(owner);
    await ownerSetStatus(owner, program.id, setIds(program)[0]!, "COMPLETED");
    const latest = await prisma.programHistory.findFirstOrThrow({
      where: { programId: program.id },
      orderBy: { sequence: "desc" },
    });
    expect(JSON.stringify(latest.snapshot)).not.toContain("performedAt");
  });
});
