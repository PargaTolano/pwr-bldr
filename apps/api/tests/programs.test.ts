import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { close, createProgram, getProgram, historyIsValid, loggedIn, prisma, publish, reset, savedProgram, seedExercises, shareProgram, users } from "./helpers";

beforeEach(reset);
afterAll(close);

describe("programs", () => {
  it("tells the coach that a trainee's account is logically deleted (R-13)", async () => {
    await seedExercises();
    const { owner, ana } = await users();
    const { program } = await savedProgram(owner);
    const coached = await shareProgram(owner, program.id, "ana@example.com", "TRAINEE").expect(201);
    const before = await getProgram(owner, coached.body.coachedCopyId);
    expect(before.access.traineeDeleted).toBeFalsy();
    expect((await getProgram(ana, coached.body.coachedCopyId)).access.traineeDeleted).toBeFalsy();

    await prisma.user.update({ where: { email: "ana@example.com" }, data: { deletedAt: new Date() } });

    const after = await getProgram(owner, coached.body.coachedCopyId);
    expect(after.access.traineeDeleted).toBe(true);
    expect((await getProgram(owner, program.id)).access.traineeDeleted).toBeFalsy();
  });

  it("creates version 1 with no weeks and writes the first history entry", async () => {
    const program = await createProgram(await loggedIn());
    expect(program).toMatchObject({ version: 1, weeks: [], dayLabeling: "NUMBERED" });
    const history = await prisma.programHistory.findMany();
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({ sequence: 1, prevHash: null });
  });

  it("creates identical programs, each with its own history, but publishes only one (009 FR-013a, FR-011)", async () => {
    const agent = await loggedIn();
    const first = await createProgram(agent, "Same");
    const second = await createProgram(agent, "Same");
    for (const { id } of [first, second]) expect(await historyIsValid(agent, id)).toBe(true);
    await publish(agent, first.id);
    const { body } = await agent
      .put(`/api/programs/${second.id}/content`)
      .send({ baseVersion: second.editVersion, program: second, visibility: "PUBLIC" })
      .expect(409);
    expect(body.code).toBe("ALREADY_PUBLISHED");
  });

  it("lists only the owner's programs, newest first", async () => {
    const a = await loggedIn();
    await createProgram(a, "First");
    await createProgram(a, "Second", "IMPERIAL");
    await createProgram(await loggedIn("b@example.com"), "Other");
    const res = await a.get("/api/programs").expect(200);
    expect(res.body.map((p: { name: string }) => p.name)).toEqual(["Second", "First"]);
    expect(res.body[0]).toMatchObject({ trainee: null, coach: null });
  });

  it("deletes logically and hides other users' programs", async () => {
    const a = await loggedIn();
    const program = await createProgram(a);
    const b = await loggedIn("b@example.com");
    await b.get(`/api/programs/${program.id}`).expect(404);
    await b.delete(`/api/programs/${program.id}`).set("Content-Type", "application/json").expect(404);
    await a.delete(`/api/programs/${program.id}`).set("Content-Type", "application/json").expect(204);
    await a.get(`/api/programs/${program.id}`).expect(404);
    expect((await a.get("/api/programs")).body).toEqual([]);
    const row = await prisma.program.findUniqueOrThrow({ where: { id: program.id } });
    expect(row.deletedAt).not.toBeNull();
  });
});
