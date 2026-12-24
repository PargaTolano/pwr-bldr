import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { endCoachingForDeletedAccount } from "../src/modules/coaching/service";
import { close, JSON_TYPE, prisma, reset, savedProgram, seedExercises, shareProgram, users } from "./helpers";

beforeEach(async () => {
  await reset();
  await seedExercises();
});
afterAll(close);

type Item = { id: string; name: string; relation: string; level: string | null; trainee: string | null; coach: string | null; updatedAt: string };

describe("program list (FR-015, FR-016)", () => {
  it("returns owned, coached and shared programs with their relation", async () => {
    const { owner, ana, ben } = await users();
    const own = (await savedProgram(owner, "Own")).program;
    const template = (await savedProgram(owner, "Template")).program;
    const coached = await shareProgram(owner, template.id, "ana@example.com", "TRAINEE").expect(201);
    const benProgram = (await savedProgram(ben, "Ben's")).program;
    await shareProgram(ben, benProgram.id, "owner@example.com", "VIEW_COPY").expect(201);

    const list: Item[] = (await owner.get("/api/programs").expect(200)).body;
    const byId = new Map(list.map((item) => [item.id, item]));
    expect(byId.get(own.id)).toMatchObject({ relation: "OWNED", level: null, trainee: null, coach: null });
    expect(byId.get(coached.body.coachedCopyId)).toMatchObject({
      relation: "COACHED",
      level: null,
      trainee: "ana@example.com",
      coach: "owner@example.com",
    });
    expect(byId.get(benProgram.id)).toMatchObject({ relation: "SHARED", level: "VIEW_COPY", coach: null });
    expect(list).toHaveLength(4);
    const dates = list.map((item) => item.updatedAt);
    expect(dates).toEqual([...dates].sort().reverse());

    const anaList: Item[] = (await ana.get("/api/programs").expect(200)).body;
    expect(anaList).toEqual([
      expect.objectContaining({
        id: coached.body.coachedCopyId,
        relation: "SHARED",
        level: "TRAINEE",
        coach: "owner@example.com",
        trainee: "ana@example.com",
      }),
    ]);
  });

  it("drops revoked shares and deleted programs, and follows the end of coaching", async () => {
    const { owner, ana, ben } = await users();
    const { program } = await savedProgram(owner);
    const full = await shareProgram(owner, program.id, "ben@example.com", "FULL").expect(201);
    const coached = await shareProgram(owner, program.id, "ana@example.com", "TRAINEE").expect(201);
    const copyId: string = coached.body.coachedCopyId;

    await owner.delete(`/api/programs/${program.id}/shares/${full.body.share.id}`).set(JSON_TYPE).expect(204);
    expect((await ben.get("/api/programs")).body).toEqual([]);

    await owner.delete(`/api/programs/${copyId}/shares/${coached.body.share.id}`).set(JSON_TYPE).expect(200);
    const anaList: Item[] = (await ana.get("/api/programs")).body;
    expect(anaList).toEqual([expect.objectContaining({ id: copyId, relation: "OWNED", trainee: null, coach: null })]);
    const ownerList: Item[] = (await owner.get("/api/programs")).body;
    expect(ownerList.map((item) => item.id)).toEqual([program.id]);

    await shareProgram(owner, program.id, "ben@example.com", "FULL").expect(201);
    await owner.delete(`/api/programs/${program.id}`).set(JSON_TYPE).expect(204);
    expect((await ben.get("/api/programs")).body).toEqual([]);
  });

  it("keeps a deleted trainee's copy in the former coach's list, read only (009 FR-037)", async () => {
    const { owner } = await users();
    const template = (await savedProgram(owner, "Template")).program;
    const coached = await shareProgram(owner, template.id, "ana@example.com", "TRAINEE").expect(201);
    const { id: userId } = await prisma.user.findUniqueOrThrow({ where: { email: "ana@example.com" } });
    await prisma.$transaction(async (tx) => {
      await tx.user.update({ where: { id: userId }, data: { deletedAt: new Date() } });
      await endCoachingForDeletedAccount(tx, userId);
    });

    const list: Item[] = (await owner.get("/api/programs").expect(200)).body;
    expect(list.find((item) => item.id === coached.body.coachedCopyId)).toMatchObject({
      relation: "COACHED",
      level: null,
      readOnly: true,
      trainee: "ana@example.com",
      coach: "owner@example.com",
    });
    expect(list).toHaveLength(2);
  });
});
