import { randomUUID } from "node:crypto";
import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app, close, createProgram, fullBlock, loggedIn, PLANK, reset, save, seedExercises, SQUAT, withBlock } from "./helpers";

beforeEach(async () => {
  await reset();
  await seedExercises();
});
afterAll(close);

describe("block tables", () => {
  it("keeps columns, sets, their order, ids and values", async () => {
    const agent = await loggedIn();
    const { ids, block } = fullBlock();
    block.exercises = [
      {
        exerciseId: PLANK,
        sets: [
          { id: randomUUID(), values: { [ids.reps]: { value: 3 }, [ids.rpe]: { value: 7.5, source: "manual" } } },
          { id: randomUUID(), values: { [ids.reps]: { value: 5 } } },
        ],
      },
      { exerciseId: SQUAT, sets: [] },
    ];
    const program = withBlock(await createProgram(agent), block);
    const res = await save(agent, program).expect(200);
    const saved = res.body.weeks[0].days[0].blocks[0];
    expect(saved.columns.map((c: { name: string }) => c.name)).toEqual(block.columns.map((c) => c.name));
    expect(saved.exercises[0]).toMatchObject({ exerciseId: PLANK, exerciseName: "Plank", sets: block.exercises[0]?.sets });
    expect(saved.exercises[1]).toMatchObject({ exerciseId: SQUAT, sets: [] });
    const reloaded = await agent.get(`/api/programs/${program.id}`).expect(200);
    expect(reloaded.body.weeks[0].days[0].blocks[0]).toEqual(saved);
    expect((await agent.get(`/api/programs/${program.id}/history/verify`)).body).toEqual({ valid: true, entries: 2 });
  });

  it("calculates each set from its own percentage", async () => {
    const agent = await loggedIn();
    const { ids, block } = fullBlock();
    const set = (percentage: number) => ({
      values: {
        [ids.reps]: { value: 3 },
        [ids.pct]: { value: percentage },
        [ids.rpe]: { value: null, source: "computed" as const },
      },
    });
    block.exercises = [{ exerciseId: SQUAT, sets: [set(70), set(90)] }];
    const program = withBlock(await createProgram(agent), block);
    program.oneRepMaxes = [{ exerciseId: SQUAT, value: 100 }];
    const res = await save(agent, program).expect(200);
    const sets = res.body.weeks[0].days[0].blocks[0].exercises[0].sets;
    expect(sets.map((s: any) => s.values[ids.weight].value)).toEqual([70, 90]);
    expect(sets[0].values[ids.rpe].value).toBeLessThan(sets[1].values[ids.rpe].value);
  });

  it("rejects an unknown exercise", async () => {
    const agent = await loggedIn();
    const { block } = fullBlock();
    block.exercises = [{ exerciseId: randomUUID(), sets: [] }];
    const res = await save(agent, withBlock(await createProgram(agent), block)).expect(400);
    expect(res.body.fieldErrors["program.weeks.0.days.0.blocks.0.exercises.0.exerciseId"]).toBeDefined();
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
