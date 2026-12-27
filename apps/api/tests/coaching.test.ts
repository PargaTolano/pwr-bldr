import type { ProgramContent } from "@pwr-bldr/shared";
import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import { endCoachingForDeletedAccount } from "../src/modules/coaching/service";
import {
  type Agent,
  JSON_TYPE,
  SQUAT,
  close,
  feedback,
  getProgram,
  PASSWORD,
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
    expect(copy.access).toEqual({ role: "OWNER", coach: "@owner", trainee: "ana@example.com", canCopy: true });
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
  });
});

const idOf = async (email: string) => (await prisma.user.findUniqueOrThrow({ where: { email } })).id;
const end = (agent: Agent, programId: string) => agent.post(`/api/programs/${programId}/coaching/end`).set(JSON_TYPE);
const dismiss = (agent: Agent, programId: string) =>
  agent.post(`/api/programs/${programId}/coaching/dismiss-notice`).set(JSON_TYPE);
const forDeletedAccount = async (email: string) => {
  const userId = await idOf(email);
  await prisma.$transaction(async (tx) => {
    await tx.user.update({ where: { id: userId }, data: { deletedAt: new Date() } });
    await endCoachingForDeletedAccount(tx, userId);
  });
};
const linkOf = (id: string) => prisma.programShare.findUniqueOrThrow({ where: { id } });

describe("ending coaching from either side (009 FR-031 to FR-036)", () => {
  it.each(["coach", "trainee"] as const)("lets the %s end it, giving the trainee a private copy", async (who) => {
    const { owner, ana, copyId, shareId } = await coached();
    const res = await end(who === "coach" ? owner : ana, copyId).expect(200);
    expect(res.body).toEqual({ newOwnerEmail: "ana@example.com" });
    const program = await prisma.program.findUniqueOrThrow({ where: { id: copyId } });
    expect(program.ownerId).toBe(await idOf("ana@example.com"));
    expect(program.visibility).toBe("PRIVATE");
    expect((await linkOf(shareId)).endReason).toBe(who === "coach" ? "COACH_ENDED" : "TRAINEE_ENDED");
    await owner.get(`/api/programs/${copyId}`).expect(404);
    expect((await getProgram(ana, copyId)).access).toMatchObject({ role: "OWNER", canCopy: true });
  });

  it("records the coach's reason when the share is revoked", async () => {
    const { owner, copyId, shareId } = await coached();
    await owner.delete(`/api/programs/${copyId}/shares/${shareId}`).set(JSON_TYPE).expect(200);
    expect((await linkOf(shareId)).endReason).toBe("COACH_ENDED");
  });

  it("keeps coaching when the coached copy is shared with its trainee again (FR-037a)", async () => {
    const { owner, ana, copyId, shareId } = await coached();
    const again = await shareProgram(owner, copyId, "ana@example.com", "TRAINEE").expect(201);
    expect(again.body.coachedCopyId).not.toBe(copyId);
    expect((await linkOf(shareId)).revokedAt).toBeNull();
    expect((await getProgram(ana, copyId)).access.role).toBe("TRAINEE");
    expect((await getProgram(ana, again.body.coachedCopyId)).access.role).toBe("TRAINEE");
  });

  it.each(["FULL", "VIEW_COPY"] as const)("refuses a %s share of the coached copy to its trainee (FR-037b)", async (level) => {
    const { owner, ana, copyId, shareId } = await coached();
    const res = await shareProgram(owner, copyId, "ana@example.com", level).expect(409);
    expect(res.body).toMatchObject({ code: "COACHING_ACTIVE", message: "End coaching before changing their access." });
    expect((await linkOf(shareId)).revokedAt).toBeNull();
    expect(await prisma.programShare.count({ where: { programId: copyId } })).toBe(1);
    expect((await getProgram(ana, copyId)).access.role).toBe("TRAINEE");
  });

  it("answers 409 the second time, to either person", async () => {
    const { owner, ana, copyId, shareId } = await coached();
    await end(ana, copyId).expect(200);
    for (const agent of [ana, owner]) {
      const res = await end(agent, copyId).expect(409);
      expect(res.body).toMatchObject({ code: "COACHING_ENDED", message: "Coaching has already ended." });
    }
    const revoked = await owner.delete(`/api/programs/${copyId}/shares/${shareId}`).set(JSON_TYPE).expect(409);
    expect(revoked.body.code).toBe("COACHING_ENDED");
  });

  it("ends once for two simultaneous requests", async () => {
    const { owner, ana, copyId } = await coached();
    const results = await Promise.all([end(owner, copyId), end(ana, copyId)]);
    expect(results.map((r) => r.status).sort()).toEqual([200, 409]);
    expect(await prisma.programHistory.count({ where: { programId: copyId } })).toBe(2);
  });

  it("refuses everyone else", async () => {
    const { owner, ben, copyId, original } = await coached();
    await end(ben, copyId).expect(404);
    await end(owner, original.id).expect(403);
    await shareProgram(owner, copyId, "ben@example.com", "FULL").expect(201);
    await end(ben, copyId).expect(403);
  });

  it("tells the new owner until they dismiss it, per account", async () => {
    const { owner, ana, copyId, shareId } = await coached();
    expect((await getProgram(ana, copyId)).access.coachingEnded).toBeUndefined();
    await end(owner, copyId).expect(200);
    expect((await getProgram(ana, copyId)).access.coachingEnded).toEqual({ coach: "@owner" });

    await dismiss(owner, copyId).expect(404);
    await dismiss(ana, copyId).expect(204);
    await dismiss(ana, copyId).expect(204);
    expect((await linkOf(shareId)).noticeDismissedAt).not.toBeNull();
    expect((await getProgram(ana, copyId)).access.coachingEnded).toBeUndefined();
  });
});

describe("the coach's name on a program (009 FR-035a)", () => {
  it.each([
    { displayName: "Coach Rivera", name: "Coach Rivera" },
    { displayName: null, name: "@owner" },
  ])("is $name with display name $displayName, and never their email", async ({ displayName, name }) => {
    const { owner, ana, copyId } = await coached();
    await prisma.user.update({ where: { email: "owner@example.com" }, data: { displayName } });
    expect((await getProgram(owner, copyId)).access.coach).toBe(name);
    const during = await getProgram(ana, copyId);
    expect(during.access.coach).toBe(name);
    await end(ana, copyId).expect(200);
    const after = await getProgram(ana, copyId);
    expect(after.access.coachingEnded).toEqual({ coach: name });
    expect(JSON.stringify([during, after])).not.toContain("owner@example.com");
  });
});

describe("ending coaching because an account is deleted (009 research R8)", () => {
  it("gives every trainee their copy when the coach is deleted", async () => {
    const { owner, ana, ben, copyId, original } = await coached();
    const second = await shareProgram(owner, original.id, "ben@example.com", "TRAINEE").expect(201);
    await forDeletedAccount("owner@example.com");

    for (const [agent, id] of [[ana, copyId], [ben, second.body.coachedCopyId]] as const) {
      expect((await getProgram(agent, id)).access).toMatchObject({ role: "OWNER", coachingEnded: { coach: "@owner" } });
    }
    expect(await prisma.programShare.count({ where: { revokedAt: null, level: "TRAINEE" } })).toBe(0);
    expect((await linkOf(second.body.share.id)).endReason).toBe("COACH_DELETED");
    await owner.get(`/api/programs/${copyId}`).expect(401);
  });

  it("keeps the coach's access, read only, when the trainee is deleted (R-13)", async () => {
    const { owner, ana, copyId, shareId } = await coached();
    await ana.delete("/api/account").send({ currentPassword: PASSWORD }).expect(204);

    expect((await linkOf(shareId)).endReason).toBe("TRAINEE_DELETED");
    const program = await prisma.program.findUniqueOrThrow({ where: { id: copyId } });
    expect(program.ownerId).toBe(await idOf("ana@example.com"));

    const copy = await getProgram(owner, copyId);
    expect(copy.access).toEqual({
      role: "FORMER_COACH",
      coach: "@owner",
      trainee: "ana@example.com",
      traineeDeleted: true,
      canCopy: false,
    });
    await save(owner, copy).expect(403);
    await feedback(owner, copyId, setIds(copy)[0]!, { version: copy.version, status: "COMPLETED" }).expect(403);
    await owner.post(`/api/programs/${copyId}/copy`).set(JSON_TYPE).expect(403);
    await shareProgram(owner, copyId, "ben@example.com", "FULL").expect(403);
    await owner.delete(`/api/programs/${copyId}`).set(JSON_TYPE).expect(403);
    await owner.get(`/api/exercises/${SQUAT}`).expect(200);
  });

  it("refuses a coach's save made during the deletion", async () => {
    const { owner, ana, copyId } = await coached();
    const copy = await getProgram(owner, copyId);
    const history = await import("../src/modules/history/service");
    const real = history.appendHistory;
    let saving: Promise<number> | undefined;
    const spy = vi.spyOn(history, "appendHistory").mockImplementation(async (...args) => {
      saving ??= save(owner, { ...copy, name: "Too late" }).then((res) => res.status);
      await new Promise((resolve) => setTimeout(resolve, 300));
      return real(...args);
    });
    await ana.delete("/api/account").send({ currentPassword: PASSWORD }).expect(204);
    expect(await saving).toBe(403);
    spy.mockRestore();
    expect((await getProgram(owner, copyId)).name).toBe(copy.name);
  });

  it("changes nothing when one step fails", async () => {
    const { owner, original, copyId } = await coached();
    await shareProgram(owner, original.id, "ben@example.com", "TRAINEE").expect(201);
    const history = await import("../src/modules/history/service");
    const real = history.appendHistory;
    let calls = 0;
    const spy = vi.spyOn(history, "appendHistory").mockImplementation((...args) => {
      if (++calls === 2) return Promise.reject(new Error("boom"));
      return real(...args);
    });
    await expect(forDeletedAccount("owner@example.com")).rejects.toThrow("boom");
    spy.mockRestore();
    expect(await prisma.programShare.count({ where: { revokedAt: null, level: "TRAINEE" } })).toBe(2);
    const stored = await prisma.program.findUniqueOrThrow({ where: { id: copyId } });
    expect(stored.ownerId).toBe(await idOf("owner@example.com"));
  });
});
