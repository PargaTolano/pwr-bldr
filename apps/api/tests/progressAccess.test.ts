import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { endCoaching, endCoachingForDeletedAccount } from "../src/modules/coaching/service";
import {
  coachScopeProgramIds,
  findTrainee,
  isCoach,
  ownScopeProgramIds,
} from "../src/lib/access/progressScope";
import { close, prisma, reset, savedProgram, seedExercises, shareProgram, users } from "./helpers";

beforeEach(async () => {
  await reset();
  await seedExercises();
});
afterAll(close);

const idOf = async (email: string) =>
  (await prisma.user.findUniqueOrThrow({ where: { email }, select: { id: true } })).id;

/**
 * Coach O (owner@example.com), trainee A (ana@example.com) and stranger B (ben@example.com).
 * O's original programs are O's own; sharing at TRAINEE level makes a coached copy owned by O.
 */
async function scenario() {
  const { owner, ana, ben } = await users();
  const ownProgram = (await savedProgram(owner, "Own")).program.id;
  const original = (await savedProgram(owner, "Coached original")).program.id;
  const copyId: string = (await shareProgram(owner, original, "ana@example.com", "TRAINEE").expect(201)).body
    .coachedCopyId;
  const fullId = (await savedProgram(owner, "Full")).program.id;
  await shareProgram(owner, fullId, "ana@example.com", "FULL").expect(201);
  const viewCopyId = (await savedProgram(owner, "View copy")).program.id;
  await shareProgram(owner, viewCopyId, "ana@example.com", "VIEW_COPY").expect(201);
  const anaOwnId = (await savedProgram(ana, "Ana's own")).program.id;
  const anaCoachedId = (await savedProgram(ana, "Ana coaches Ben")).program.id;
  const anaCopyForBen: string = (await shareProgram(ana, anaCoachedId, "ben@example.com", "TRAINEE").expect(201)).body
    .coachedCopyId;
  const deletedCopy: string = (
    await shareProgram(owner, (await savedProgram(owner, "Deleted")).program.id, "ana@example.com", "TRAINEE").expect(201)
  ).body.coachedCopyId;
  await prisma.program.update({ where: { id: deletedCopy }, data: { deletedAt: new Date() } });
  return {
    ids: { owner: await idOf("owner@example.com"), ana: await idOf("ana@example.com"), ben: await idOf("ben@example.com") },
    ownProgram,
    original,
    copyId,
    fullId,
    viewCopyId,
    anaOwnId,
    anaCoachedId,
    anaCopyForBen,
    deletedCopy,
  };
}

describe("own scope (007 research R6)", () => {
  it("includes owned programs without a trainee share and coached copies the user trains on", async () => {
    const s = await scenario();
    const anas = await ownScopeProgramIds(prisma, s.ids.ana);
    expect(anas).toContain(s.copyId);
    expect(anas).toContain(s.anaOwnId);
    expect(anas).toContain(s.anaCoachedId);
  });

  it("excludes full and view-and-copy shares, coached originals and deleted programs", async () => {
    const s = await scenario();
    const anas = await ownScopeProgramIds(prisma, s.ids.ana);
    expect(anas).not.toContain(s.fullId);
    expect(anas).not.toContain(s.viewCopyId);
    expect(anas).not.toContain(s.anaCopyForBen);
    expect(anas).not.toContain(s.deletedCopy);
  });

  it("excludes coached copies from the coach's own scope", async () => {
    const s = await scenario();
    const owners = await ownScopeProgramIds(prisma, s.ids.owner);
    expect(owners).toContain(s.ownProgram);
    expect(owners).toContain(s.original);
    expect(owners).toContain(s.fullId);
    expect(owners).not.toContain(s.copyId);
  });
});

describe("coach scope (007 FR-003, research R6)", () => {
  it("contains only the coach's programs coached for that trainee", async () => {
    const s = await scenario();
    expect(await coachScopeProgramIds(prisma, s.ids.owner, s.ids.ana)).toEqual([s.copyId]);
  });

  it("is empty for anyone who does not coach that trainee", async () => {
    const s = await scenario();
    expect(await coachScopeProgramIds(prisma, s.ids.owner, s.ids.ben)).toEqual([]);
    expect(await coachScopeProgramIds(prisma, s.ids.ben, s.ids.ana)).toEqual([]);
  });
});

describe("coach and trainee lookup (007 research R7)", () => {
  it("is a coach only with a non-deleted program shared at trainee level", async () => {
    const s = await scenario();
    expect(await isCoach(prisma, s.ids.owner)).toBe(true);
    expect(await isCoach(prisma, s.ids.ben)).toBe(false);
  });

  it("finds a trainee of the coach and refuses everyone else (404 in the routes)", async () => {
    const s = await scenario();
    expect(await findTrainee(prisma, s.ids.owner, s.ids.ana)).toMatchObject({ id: s.ids.ana, email: "ana@example.com" });
    expect(await findTrainee(prisma, s.ids.owner, s.ids.ben)).toBeNull();
    expect(await findTrainee(prisma, s.ids.ben, s.ids.ana)).toBeNull();
  });

  it("still finds a logically deleted trainee, marked as deleted (R-13)", async () => {
    const s = await scenario();
    await prisma.user.update({ where: { id: s.ids.ana }, data: { deletedAt: new Date() } });
    expect(await findTrainee(prisma, s.ids.owner, s.ids.ana)).toMatchObject({ deletedAt: expect.any(Date) });
  });
});

describe("coaching ends (R-09, SC-007)", () => {
  it("moves the coached copy to the trainee: it joins their own scope and leaves the coach's view", async () => {
    const s = await scenario();
    const share = await prisma.programShare.findFirstOrThrow({
      where: { programId: s.copyId, level: "TRAINEE", revokedAt: null },
    });
    await prisma.$transaction((tx) =>
      endCoaching(tx, { id: share.id, programId: s.copyId, recipientId: share.recipientId }, "COACH_ENDED"),
    );

    expect(await ownScopeProgramIds(prisma, s.ids.ana)).toContain(s.copyId);
    expect(await coachScopeProgramIds(prisma, s.ids.owner, s.ids.ana)).toEqual([]);
    expect(await findTrainee(prisma, s.ids.owner, s.ids.ana)).toBeNull();
  });
});

describe("a deleted trainee's copy stays in the former coach's view (009 FR-037)", () => {
  async function deleted() {
    const s = await scenario();
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: s.ids.ana }, data: { deletedAt: new Date() } });
      await endCoachingForDeletedAccount(tx, s.ids.ana);
    });
    return s;
  }

  it("keeps the coach scope, the trainee and the coach role", async () => {
    const s = await deleted();
    expect(await coachScopeProgramIds(prisma, s.ids.owner, s.ids.ana)).toEqual([s.copyId]);
    expect(await findTrainee(prisma, s.ids.owner, s.ids.ana)).toMatchObject({ deletedAt: expect.any(Date) });
    expect(await isCoach(prisma, s.ids.owner)).toBe(true);
    expect(await coachScopeProgramIds(prisma, s.ids.ben, s.ids.ana)).toEqual([]);
  });

  it("drops them once the account is no longer deleted", async () => {
    const s = await deleted();
    await prisma.user.update({ where: { id: s.ids.ana }, data: { deletedAt: null } });
    expect(await findTrainee(prisma, s.ids.owner, s.ids.ana)).toBeNull();
    expect(await isCoach(prisma, s.ids.owner)).toBe(false);
  });
});
