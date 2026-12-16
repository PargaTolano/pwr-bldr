import request from "supertest";
import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { app, close, createProgram, JSON_TYPE, loggedIn, reset } from "./helpers";

beforeEach(reset);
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
