import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
 JSON_TYPE,
 close, createProgram, historyIsValid, prisma, reset, savedProgram, seedExercises, shareProgram, users, publish, getProgram } from "./helpers";

beforeEach(async () => {
  await reset();
  await seedExercises();
});
afterAll(close);

const emailError = async (res: { status: number; body: { fieldErrors?: Record<string, string[]> } }) => {
  expect(res.status).toBe(400);
  return res.body.fieldErrors?.email;
};

describe("sharing", () => {
  it("shares by email, case-insensitively", async () => {
    const { owner, ana } = await users();
    const { program } = await savedProgram(owner);
    const res = await shareProgram(owner, program.id, " ANA@example.com ", "FULL").expect(201);
    expect(res.body).toMatchObject({
      share: { recipientEmail: "ana@example.com", level: "FULL", programId: program.id },
      coachedCopyId: null,
    });
    await ana.get(`/api/programs/${program.id}`).expect(200);
  });

  it("refuses empty, invalid, unknown, deleted and own addresses (FR-003)", async () => {
    const { owner } = await users();
    const { program } = await savedProgram(owner);
    await prisma.user.update({ where: { email: "ben@example.com" }, data: { deletedAt: new Date() } });
    const send = (email: string) => shareProgram(owner, program.id, email, "FULL");
    expect(await emailError(await send(""))).toEqual(["Enter a valid email address."]);
    expect(await emailError(await send("nope"))).toEqual(["Enter a valid email address."]);
    expect(await emailError(await send("nobody@example.com"))).toEqual(["No active account uses this email."]);
    expect(await emailError(await send("ben@example.com"))).toEqual(["No active account uses this email."]);
    expect(await emailError(await send("owner@example.com"))).toEqual([
      "You cannot share a program with yourself.",
    ]);
    expect(await prisma.programShare.count()).toBe(0);
  });

  it("replaces the level when sharing again (R-16), keeping the old row", async () => {
    const { owner } = await users();
    const { program } = await savedProgram(owner);
    await shareProgram(owner, program.id, "ana@example.com", "FULL").expect(201);
    await shareProgram(owner, program.id, "ana@example.com", "VIEW_COPY").expect(201);
    const rows = await prisma.programShare.findMany({ orderBy: { createdAt: "asc" } });
    expect(rows.map((r) => [r.level, r.revokedAt === null])).toEqual([
      ["FULL", false],
      ["VIEW_COPY", true],
    ]);
    const list = await owner.get(`/api/programs/${program.id}/shares`).expect(200);
    expect(list.body).toMatchObject([{ recipientEmail: "ana@example.com", level: "VIEW_COPY" }]);
  });

  it("assigns a program without weeks to two trainees (009 FR-013a)", async () => {
    const { owner } = await users();
    const { id } = await createProgram(owner, "Empty");
    for (const email of ["ana@example.com", "ben@example.com"]) {
      const { coachedCopyId } = (await shareProgram(owner, id, email, "TRAINEE").expect(201)).body;
      expect(await historyIsValid(owner, coachedCopyId)).toBe(true);
    }
  });

  it("turns a share into coaching and never replaces a coached copy (FR-004)", async () => {
    const { owner, ana } = await users();
    const { program } = await savedProgram(owner);
    await shareProgram(owner, program.id, "ana@example.com", "FULL").expect(201);
    const first = await shareProgram(owner, program.id, "ana@example.com", "TRAINEE").expect(201);
    expect(first.body.coachedCopyId).toEqual(expect.any(String));
    expect(first.body.share.programId).toBe(first.body.coachedCopyId);
    await ana.get(`/api/programs/${program.id}`).expect(404);

    const second = await shareProgram(owner, program.id, "ana@example.com", "TRAINEE").expect(201);
    expect(second.body.coachedCopyId).not.toBe(first.body.coachedCopyId);
    await shareProgram(owner, program.id, "ana@example.com", "FULL").expect(201);

    for (const id of [program.id, first.body.coachedCopyId, second.body.coachedCopyId]) {
      await ana.get(`/api/programs/${id}`).expect(200);
    }
    const active = await prisma.programShare.findMany({ where: { revokedAt: null } });
    expect(active.map((s) => s.level).sort()).toEqual(["FULL", "TRAINEE", "TRAINEE"]);
  });

  it("lists active shares and revokes full and view shares (FR-013)", async () => {
    const { owner, ana, ben } = await users();
    const { program } = await savedProgram(owner);
    const full = await shareProgram(owner, program.id, "ana@example.com", "FULL").expect(201);
    await shareProgram(owner, program.id, "ben@example.com", "VIEW_COPY").expect(201);
    await publish(owner, program.id);
    const copy = await ben.post(`/api/programs/${program.id}/copy`).set(JSON_TYPE).expect(201);
    // Private again: otherwise a revoked user could still open it as a visitor.
    const published = await getProgram(owner, program.id);
    await owner
      .put(`/api/programs/${program.id}/content`)
      .send({ baseVersion: published.editVersion, program: published, visibility: "PRIVATE" })
      .expect(200);

    await owner.delete(`/api/programs/${program.id}/shares/${full.body.share.id}`).set(JSON_TYPE).expect(204);
    await ana.get(`/api/programs/${program.id}`).expect(404);
    const list = await owner.get(`/api/programs/${program.id}/shares`).expect(200);
    expect(list.body.map((s: { recipientEmail: string }) => s.recipientEmail)).toEqual(["ben@example.com"]);
    await owner.delete(`/api/programs/${program.id}/shares/${full.body.share.id}`).set(JSON_TYPE).expect(404);

    const benShare = list.body[0].id;
    await owner.delete(`/api/programs/${program.id}/shares/${benShare}`).set(JSON_TYPE).expect(204);
    await ben.get(`/api/programs/${copy.body.id}`).expect(200);
    // Shares are never deleted (R-10).
    expect(await prisma.programShare.count()).toBe(2);
  });
});
