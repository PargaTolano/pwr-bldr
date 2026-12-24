import request from "supertest";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { auth } from "../src/lib/supabase/client";
import { app, close, createProgram, JSON_TYPE, loggedIn, PASSWORD, prisma, reset } from "./helpers";
import { totp } from "./totp";

beforeEach(reset);
afterEach(() => vi.unstubAllEnvs());
afterAll(close);

type Method = "get" | "post" | "put" | "delete";

const routes = (id: string): [Method, string][] => [
  ["post", "/api/auth/logout"],
  ["get", "/api/auth/me"],
  ["get", "/api/programs"],
  ["post", "/api/programs"],
  ["get", `/api/programs/${id}`],
  ["put", `/api/programs/${id}/content`],
  ["delete", `/api/programs/${id}`],
  ["get", `/api/programs/${id}/history`],
  ["get", `/api/programs/${id}/history/verify`],
  ["post", "/api/calc/one-rep-max"],
  ["post", "/api/calc/preview"],
  ["get", "/api/exercises"],
  ["get", "/api/exercises/Barbell_Squat"],
  ["get", "/api/exercise-images/Barbell_Squat/0.jpg"],
];

describe("protected routes", () => {
  it("all require a session (SC-003)", async () => {
    for (const [method, url] of routes("00000000-0000-4000-8000-000000000000")) {
      const res = await request(app)[method](url).set(JSON_TYPE);
      expect(res.status, `${method} ${url}`).toBe(401);
    }
  });

  const ID = "00000000-0000-4000-8000-000000000000";
  /** The routes that answered with anything but a refusal. */
  async function open(cookies: string, list = routes(ID)) {
    const answered: string[] = [];
    for (const [method, url] of list) {
      const res = await request(app)[method](url).set(JSON_TYPE).set("Cookie", cookies);
      if (res.status !== 401 && res.status !== 503) answered.push(`${method} ${url} ${res.status}`);
    }
    return answered;
  }

  async function session(email = "a@example.com") {
    await loggedIn(email);
    const res = await request(app).post("/api/auth/login").send({ email, password: PASSWORD }).expect(200);
    return (res.headers["set-cookie"] as unknown as string[]).map((c) => c.split(";")[0]).join("; ");
  }

  it("refuse an ended session (SC-006)", async () => {
    const cookies = await session();
    await request(app).post("/api/auth/logout").set(JSON_TYPE).set("Cookie", cookies).expect(204);
    expect(await open(cookies)).toEqual([]);
  });

  it("refuse a deleted account", async () => {
    const cookies = await session();
    await prisma.user.updateMany({ data: { deletedAt: new Date() } });
    expect(await open(cookies)).toEqual([]);
  });

  it("refuse a password-only session of a user with two-factor, except to log out", async () => {
    const cookies = await session();
    const other = await auth.passwordGrant("a@example.com", PASSWORD);
    const factor = await auth.enrollFactor(other.access_token, { factor_type: "totp", friendly_name: "app" });
    const challenge = await auth.challengeFactor(other.access_token, factor.id);
    const code = totp((factor.totp as { secret: string }).secret);
    await auth.verifyFactor(other.access_token, factor.id, { challenge_id: challenge.id, code });
    // Adding the first method ends the other sessions, so this one is new and has the password only.
    const res = await request(app).post("/api/auth/login").send({ email: "a@example.com", password: PASSWORD }).expect(200);
    const half = (res.headers["set-cookie"] as unknown as string[]).map((c) => c.split(";")[0]).join("; ");
    expect(await open(half, routes(ID).filter(([, url]) => url !== "/api/auth/logout"))).toEqual([]);
    expect(await open(cookies)).toEqual([]);
  });

  it("refuse everything when Auth is down (FR-028)", async () => {
    const cookies = await session();
    vi.stubEnv("SUPABASE_AUTH_URL", "http://127.0.0.1:1");
    expect(await open(cookies)).toEqual([]);
  });

  it("hide another user's program (SC-004)", async () => {
    const program = await createProgram(await loggedIn());
    const b = await loggedIn("b@example.com");
    const own = routes(program.id).filter(([, url]) => url.includes(program.id));
    for (const [method, url] of own) {
      const body = method === "put" ? { baseVersion: 1, program } : undefined;
      const res = await b[method](url).set(JSON_TYPE).send(body);
      expect(res.status, `${method} ${url}`).toBe(404);
    }
  });
});
