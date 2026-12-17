import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app, close, loggedIn, reset, seedExercises, SQUAT } from "./helpers";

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
