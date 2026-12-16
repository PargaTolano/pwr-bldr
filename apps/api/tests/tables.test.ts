import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app, close, createProgram, fullBlock, loggedIn, reset, save, seedExercises, withBlock } from "./helpers";

beforeEach(async () => {
  await reset();
  await seedExercises();
});
afterAll(close);

describe("block tables", () => {
  it("round-trips columns and rows", async () => {
    const agent = await loggedIn();
    const { ids, block } = fullBlock();
    block.rows = [{ exerciseId: "Plank", values: { [ids.sets]: { value: 3 }, [ids.rpe]: { value: 7.5, source: "manual" } } }];
    const program = withBlock(await createProgram(agent), block);
    const res = await save(agent, program).expect(200);
    const saved = res.body.weeks[0].days[0].blocks[0];
    expect(saved.columns.map((c: { name: string }) => c.name)).toEqual(block.columns.map((c) => c.name));
    expect(saved.rows[0]).toMatchObject({ exerciseId: "Plank", exerciseName: "Plank", values: block.rows[0]?.values });
  });

  it("rejects an unknown exercise", async () => {
    const agent = await loggedIn();
    const { block } = fullBlock();
    block.rows = [{ exerciseId: "Nope", values: {} }];
    const res = await save(agent, withBlock(await createProgram(agent), block)).expect(400);
    expect(res.body.fieldErrors["program.weeks.0.days.0.blocks.0.rows.0.exerciseId"]).toBeDefined();
  });

  it("searches the catalog", async () => {
    const agent = await loggedIn();
    const names = async (query: string) =>
      (await agent.get("/api/exercises").query({ query }).expect(200)).body.map((e: { name: string }) => e.name);
    expect(await names("sQuAt")).toEqual(["Barbell Squat"]);
    expect(await names("zzzz")).toEqual([]);
    expect(await names("%")).toEqual([]);
    expect((await agent.get("/api/exercises?limit=1")).body).toHaveLength(1);
    await request(app).get("/api/exercises").expect(401);
  });
});
