import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import request from "supertest";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createApp } from "../src/app";
import { appUrl, appUrlProblem } from "../src/lib/appUrl";
import { close, reset } from "./helpers";

afterEach(() => vi.unstubAllEnvs());

describe("the public address (FR-089)", () => {
  it("is localhost when nothing is configured", () => {
    vi.stubEnv("APP_URL", undefined);
    expect(appUrl()).toBe("http://localhost:5173");
    expect(appUrlProblem()).toBeNull();
  });

  it.each(["http://localhost:5173", "http://localhost", "https://app.example", "https://app.example:8443"])(
    "accepts %s",
    (url) => {
      vi.stubEnv("APP_URL", url);
      expect(appUrlProblem()).toBeNull();
    },
  );

  it.each([
    "http://app.example",
    "http://100.64.0.1:5173",
    "http://localhost.example",
    "https://app.example/",
    "https://app.example/path",
    "https://user@app.example",
    "ftp://localhost",
    "app.example",
    "",
  ])("refuses %j", (url) => {
    vi.stubEnv("APP_URL", url);
    expect(appUrlProblem()).toContain("APP_URL");
  });

  it("stops the API from starting when it is refused, saying why", () => {
    const { status, stderr } = spawnSync("pnpm", ["exec", "tsx", "src/server.ts"], {
      cwd: fileURLToPath(new URL("..", import.meta.url)),
      env: { ...process.env, APP_URL: "http://app.example", PORT: "0" },
      encoding: "utf8",
      timeout: 10_000,
    });
    expect(status).toBe(1);
    expect(stderr).toContain("APP_URL");
  }, 15_000);
});

describe("the caller's address behind proxies (FR-086)", () => {
  beforeEach(reset);
  afterAll(close);

  /** Four wrong passwords from one device, then one from another; how long that last one took. */
  async function lastAttempt(hops: string | undefined) {
    vi.stubEnv("PROXY_HOPS", hops);
    const app = createApp();
    const attempt = (device: string) =>
      request(app)
        .post("/api/auth/login")
        .set("X-Forwarded-For", `${device}, 172.18.0.1`)
        .send({ email: "a@example.com", password: "wrongpassword" })
        .expect(401);
    for (let i = 0; i < 4; i++) await attempt("100.64.0.1");
    const start = Date.now();
    await attempt("100.64.0.2");
    return Date.now() - start;
  }

  it("tells devices apart when both proxies are counted", async () => {
    expect(await lastAttempt("2")).toBeLessThan(900);
  });

  it("trusts only one proxy by default", async () => {
    expect(await lastAttempt(undefined)).toBeGreaterThanOrEqual(1000);
  });
});
