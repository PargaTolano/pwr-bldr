import express from "express";
import request from "supertest";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type CookieName, readCookie, setCookie, setSessionCookies } from "../src/lib/supabase/cookies";

const app = express();
app.get("/set", (_req, res) => {
  setSessionCookies(res, { access: "a-token", refresh: "r-token" });
  setCookie(res, "pb_confirm", { action: "delete" });
  res.end();
});
app.get("/read/:name", (req, res) => {
  res.json({ value: readCookie(req, req.params.name as CookieName) });
});

const set = async () => (await request(app).get("/set")).headers["set-cookie"] as unknown as string[];
const read = async (name: string, cookie: string) =>
  (await request(app).get(`/read/${name}`).set("Cookie", cookie)).body.value;

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
});

describe("cookies", () => {
  it("are httpOnly, SameSite=Lax and only for /api", async () => {
    for (const cookie of await set()) {
      expect(cookie).toContain("HttpOnly");
      expect(cookie).toContain("SameSite=Lax");
      expect(cookie).toContain("Path=/api");
      expect(cookie).not.toContain("Secure");
    }
  });

  it("are Secure in production", async () => {
    vi.stubEnv("NODE_ENV", "production");
    for (const cookie of await set()) expect(cookie).toContain("Secure");
  });

  it("are Secure when the public address is HTTPS", async () => {
    vi.stubEnv("APP_URL", "https://app.example");
    for (const cookie of await set()) expect(cookie).toContain("Secure");
  });

  it("can be read back, but not edited, renamed or used after their end", async () => {
    const cookies = (await set()).map((c) => c.split(";")[0]!);
    const access = cookies[0]!;
    expect(await read("pb_access", access)).toBe("a-token");
    expect(await read("pb_access", `${access}x`)).toBeNull();
    expect(await read("pb_refresh", access.replace("pb_access", "pb_refresh"))).toBeNull();
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(Date.now() + 6 * 60 * 1000);
    expect(await read("pb_confirm", cookies[2]!)).toBeNull();
    expect(await read("pb_access", access)).toBe("a-token");
  });
});
