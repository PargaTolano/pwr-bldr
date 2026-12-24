import { createHash } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { isBreached } from "../src/lib/security/breach";

const sha1 = (value: string) => createHash("sha1").update(value).digest("hex").toUpperCase();
const PASSWORD = "password-1234";
const answer = (lines: string) => vi.fn(async (_url: string | URL | Request, _init?: RequestInit) => new Response(lines));

describe("breach check (FR-033)", () => {
  it("refuses a known password", async () => {
    const fetcher = answer(`0000000000000000000000000000000000A:3\r\n${sha1(PASSWORD).slice(5)}:12`);
    expect(await isBreached(PASSWORD, fetcher)).toBe(true);
  });

  it("accepts an unknown one and ignores padding lines", async () => {
    expect(await isBreached(PASSWORD, answer(`${sha1(PASSWORD).slice(5)}:0`))).toBe(false);
  });

  it("sends only the first 5 characters of the SHA-1", async () => {
    const fetcher = answer("");
    await isBreached(PASSWORD, fetcher);
    const [url, init] = fetcher.mock.calls[0]!;
    expect(String(url).endsWith(`/${sha1(PASSWORD).slice(0, 5)}`)).toBe(true);
    expect(JSON.stringify([url, init])).not.toContain(sha1(PASSWORD).slice(5));
    expect(JSON.stringify([url, init])).not.toContain(PASSWORD);
  });

  it("accepts the password on an error", async () => {
    expect(await isBreached(PASSWORD, async () => new Response("", { status: 503 }))).toBe(false);
    expect(await isBreached(PASSWORD, async () => Promise.reject(new Error("offline")))).toBe(false);
  });

  it("accepts the password after 2 seconds without an answer", async () => {
    const silent = (_url: unknown, init?: RequestInit) =>
      new Promise<Response>((_resolve, reject) => init!.signal!.addEventListener("abort", () => reject(new Error("aborted"))));
    const start = Date.now();
    expect(await isBreached(PASSWORD, silent)).toBe(false);
    expect(Date.now() - start).toBeGreaterThanOrEqual(1900);
    expect(Date.now() - start).toBeLessThan(3000);
  });
});
