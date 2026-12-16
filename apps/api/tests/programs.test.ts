import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { close, createProgram, loggedIn, prisma, reset } from "./helpers";

beforeEach(reset);
afterAll(close);

describe("programs", () => {
  it("creates version 1 with no weeks and writes the first history entry", async () => {
    const program = await createProgram(await loggedIn());
    expect(program).toMatchObject({ version: 1, weeks: [], dayLabeling: "NUMBERED" });
    const history = await prisma.programHistory.findMany();
    expect(history).toHaveLength(1);
    expect(history[0]).toMatchObject({ sequence: 1, prevHash: null });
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
