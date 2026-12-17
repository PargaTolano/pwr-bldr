import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app, close, createProgram, fullBlock, loggedIn, prisma, reset, save, withBlock } from "./helpers";
import { create } from "./upload";

beforeEach(reset);
afterAll(close);

describe("custom exercises", () => {
  it("creates a private exercise with the creator and a dataset-style slug", async () => {
    const agent = await loggedIn();
    const res = await create(agent, {
      name: "  3/4 Sit-Up ",
      equipment: "body only",
      instructions: ["Lie down"],
      primaryMuscles: ["abdominals"],
    }).expect(201);
    expect(res.body).toMatchObject({ name: "3/4 Sit-Up", custom: true, equipment: "body only", images: [] });
    const row = await prisma.exercise.findUniqueOrThrow({ where: { id: res.body.id } });
    const user = await prisma.user.findFirstOrThrow();
    expect(row).toMatchObject({ slug: "3_4_Sit-Up", createdById: user.id });
  });

  it("allows the same name twice", async () => {
    const agent = await loggedIn();
    const a = await create(agent, { name: "Row" }).expect(201);
    const b = await create(agent, { name: "Row" }).expect(201);
    expect(a.body.id).not.toBe(b.body.id);
    expect((await agent.get("/api/exercises?query=row")).body).toHaveLength(2);
  });

  it("rejects invalid input, a missing header and a missing session", async () => {
    const agent = await loggedIn();
    const missing = await create(agent, {}).expect(400);
    expect(missing.body.fieldErrors.name).toBeDefined();
    await create(agent, { name: "()" }).expect(400);
    await create(agent, { name: "Row", equipment: "spoon" }).expect(400);
    await agent.post("/api/exercises").field("data", '{"name":"Row"}').expect(400);
    await create(agent, "not json").expect(400);
    await create(request.agent(app), { name: "Row" }).expect(401);
    expect(await prisma.exercise.count()).toBe(0);
  });

  it("hides an exercise from other users", async () => {
    const a = await loggedIn();
    const { body } = await create(a, { name: "Secret Press" }).expect(201);
    const b = await loggedIn("b@example.com");
    expect((await b.get("/api/exercises?query=secret")).body).toEqual([]);
    await b.get(`/api/exercises/${body.id}`).expect(404);
    const { block } = fullBlock();
    block.exercises = [{ exerciseId: body.id, sets: [] }];
    const res = await save(b, withBlock(await createProgram(b), block)).expect(400);
    expect(Object.values(res.body.fieldErrors)).toEqual([["Unknown exercise."]]);
    await save(a, withBlock(await createProgram(a), block)).expect(200);
  });
});
