import { afterAll, beforeEach, describe, expect, it } from "vitest";
import {
 JSON_TYPE,
 close, getProgram, prisma, reset, savedProgram, seedExercises, shareProgram, users } from "./helpers";

beforeEach(async () => {
  await reset();
  await seedExercises();
});
afterAll(close);

describe("copy to my programs (FR-006)", () => {
  it("lets view-and-copy, full and owner copy, and refuses trainees", async () => {
    const { owner, ana, ben } = await users();
    const { program } = await savedProgram(owner);
    await shareProgram(owner, program.id, "ben@example.com", "VIEW_COPY").expect(201);
    const coached = await shareProgram(owner, program.id, "ana@example.com", "TRAINEE").expect(201);
    await ana.post(`/api/programs/${coached.body.coachedCopyId}/copy`).set(JSON_TYPE).expect(403);
    await owner.post(`/api/programs/${program.id}/copy`).set(JSON_TYPE).expect(201);

    const res = await ben.post(`/api/programs/${program.id}/copy`).set(JSON_TYPE).expect(201);
    const copy = await getProgram(ben, res.body.id);
    expect(copy.access.role).toBe("OWNER");
    expect(copy.name).toBe(`${program.name} (copy)`);
    for (const set of copy.weeks[0]!.days[0]!.blocks[0]!.exercises[0]!.sets) {
      expect(set.status).toBe("PENDING");
    }
    const benId = (await prisma.user.findUniqueOrThrow({ where: { email: "ben@example.com" } })).id;
    const history = await prisma.programHistory.findMany({ where: { programId: res.body.id } });
    expect(history.map((h) => h.ownerId)).toEqual([benId]);
  });

  it("names a copy of a 100-character program within the limit", async () => {
    const { owner, ben } = await users();
    const { program } = await savedProgram(owner, "a".repeat(100));
    await shareProgram(owner, program.id, "ben@example.com", "VIEW_COPY").expect(201);
    const res = await ben.post(`/api/programs/${program.id}/copy`).set(JSON_TYPE).expect(201);
    const copy = await getProgram(ben, res.body.id);
    expect(copy.name).toBe(`${"a".repeat(93)} (copy)`);
  });

  it("keeps the source name on a coached copy made by a trainee share", async () => {
    const { owner, ana } = await users();
    const { program } = await savedProgram(owner);
    const coached = await shareProgram(owner, program.id, "ana@example.com", "TRAINEE").expect(201);
    const copy = await getProgram(ana, coached.body.coachedCopyId);
    expect(copy.name).toBe(program.name);
  });
});
