import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app, close, loggedIn, prisma, reset } from "./helpers";

const creds = { email: "a@example.com", password: "password123" };
const INCORRECT = "Email or password is incorrect.";

beforeEach(reset);
afterAll(close);

describe("auth", () => {
  it("registers and starts a session", async () => {
    const agent = await loggedIn();
    const me = await agent.get("/api/auth/me").expect(200);
    expect(me.body.user.email).toBe(creds.email);
    const user = await prisma.user.findFirstOrThrow();
    expect(user.passwordHash).toMatch(/^\$argon2id\$/);
  });

  it("rejects a duplicate email in any letter case, even for deleted accounts (R-14)", async () => {
    await loggedIn();
    const again = await request(app)
      .post("/api/auth/register")
      .send({ ...creds, email: "A@Example.com" })
      .expect(409);
    expect(again.body.message).toBe("This email is already in use.");
    await prisma.user.updateMany({ data: { deletedAt: new Date() } });
    await request(app).post("/api/auth/register").send(creds).expect(409);
  });

  it("rejects short passwords", async () => {
    const res = await request(app)
      .post("/api/auth/register")
      .send({ ...creds, password: "short" })
      .expect(400);
    expect(res.body.fieldErrors.password).toBeDefined();
  });

  it("gives one message for every login failure", async () => {
    await loggedIn();
    const attempt = (body: object) => request(app).post("/api/auth/login").send(body).expect(401);
    expect((await attempt({ ...creds, password: "wrongpassword" })).body.message).toBe(INCORRECT);
    expect((await attempt({ ...creds, email: "b@example.com" })).body.message).toBe(INCORRECT);
    await prisma.user.updateMany({ data: { deletedAt: new Date() } });
    expect((await attempt(creds)).body.message).toBe(INCORRECT);
  });

  it("ends the session on logout", async () => {
    const agent = await loggedIn();
    await agent.post("/api/auth/logout").set("Content-Type", "application/json").expect(204);
    await agent.get("/api/auth/me").expect(401);
  });

  it("rejects changing requests that are not JSON", async () => {
    await request(app).post("/api/auth/login").type("form").send(creds).expect(400);
  });

  it("returns no internals for malformed JSON", async () => {
    const res = await request(app)
      .post("/api/auth/login")
      .set("Content-Type", "application/json")
      .send("{bad")
      .expect(400);
    expect(res.body).toEqual({ message: "The request could not be read." });
  });
});
