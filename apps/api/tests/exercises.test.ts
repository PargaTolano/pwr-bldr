import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { randomUUID } from "node:crypto";
import {
  app,
  close,
  createProgram,
  fullBlock,
  getProgram,
  loggedIn,
  reset,
  save,
  seedExercises,
  shareProgram,
  SQUAT,
  users,
  withBlock,
} from "./helpers";
import { create } from "./upload";

beforeEach(async () => {
  await reset();
  await seedExercises();
});
afterAll(close);

describe("exercise details", () => {
  it("returns the detail shape", async () => {
    const agent = await loggedIn();
    const res = await agent.get(`/api/exercises/${SQUAT}`).expect(200);
    expect(res.body).toMatchObject({
      name: "Barbell Squat",
      instructions: ["Step one"],
      images: ["/api/exercise-images/Barbell_Squat/0.jpg"],
      equipment: "barbell",
      custom: false,
    });
    await agent.get("/api/exercises/unknown").expect(404);
  });

  it("serves images only with a session and never outside the folder", async () => {
    const url = "/api/exercise-images/Barbell_Squat/0.jpg";
    await request(app).get(url).expect(401);
    const agent = await loggedIn();
    await agent.get(url).expect(200).expect("Content-Type", /image\/jpeg/);
    await agent.get("/api/exercise-images/..%2F..%2Fetc%2Fpasswd").expect(404);
  });
});

const png = Buffer.concat([Buffer.from("\x89PNG\r\n\x1a\n", "latin1"), Buffer.alloc(20)]);

describe("custom exercises in public programs (009 FR-012)", () => {
  it("opens them to visitors only while public, and never in search", async () => {
    const { owner, ben } = await users();
    const custom = (await create(owner, { name: "Secret Lift" }, [[png, "a.png"]]).expect(201)).body;
    const program = await createProgram(owner);
    const { block } = fullBlock();
    block.exercises = [{ id: randomUUID(), exerciseId: custom.id, sets: [] }];
    const saved = (await save(owner, withBlock(program, block)).expect(200)).body;
    await ben.get(`/api/exercises/${custom.id}`).expect(404);

    const put = (visibility: string, content: typeof saved) =>
      owner.put(`/api/programs/${program.id}/content`).send({ baseVersion: content.editVersion, program: content, visibility }).expect(200);
    const published = (await put("PUBLIC", saved)).body;
    await ben.get(`/api/exercises/${custom.id}`).expect(200);
    await ben.get(custom.images[0]).expect(200);
    expect((await ben.get("/api/exercises?query=Secret").expect(200)).body).toEqual([]);

    await put("PRIVATE", published);
    await ben.get(`/api/exercises/${custom.id}`).expect(404);
    await ben.get(custom.images[0]).expect(404);
  });
});

describe("custom exercises in shared programs (FR-011)", () => {

  it("can be viewed and saved inside the shared program, but not searched", async () => {
    const { owner, ana } = await users();
    const custom = (await create(owner, { name: "Owner Lift" }, [[png, "a.png"]]).expect(201)).body;
    const hidden = (await create(owner, { name: "Hidden Lift" }).expect(201)).body;
    const program = await createProgram(owner);
    const { block } = fullBlock();
    block.exercises = [{ id: randomUUID(), exerciseId: custom.id, sets: [] }];
    const saved = (await save(owner, withBlock(program, block)).expect(200)).body;

    await ana.get(`/api/exercises/${custom.id}`).expect(404);
    await shareProgram(owner, saved.id, "ana@example.com", "FULL").expect(201);
    await ana.get(`/api/exercises/${custom.id}`).expect(200);
    await ana.get(custom.images[0]).expect(200);
    await ana.get(`/api/exercises/${hidden.id}`).expect(404);
    const search = await ana.get("/api/exercises?query=Lift").expect(200);
    expect(search.body).toEqual([]);

    await save(ana, await getProgram(ana, saved.id)).expect(200);
    // Adding another user's exercise that the program does not use yet is still refused.
    const withHidden = await getProgram(ana, saved.id);
    withHidden.weeks[0]!.days[0]!.blocks[0]!.exercises.push({ id: randomUUID(), exerciseId: hidden.id, sets: [] });
    await save(ana, withHidden).expect(400);
    void SQUAT;
  });
});
