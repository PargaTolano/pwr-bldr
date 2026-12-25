// Seeds the data the 008 frames draw (feature 008, T005): the coach "@coach" with a display name, a
// 104 character bio, a phone ending in 4821, an authenticator app and 8 of 10 recovery codes left.
// Text messages are not a second step: the frame draws them as not set up. It goes through the API, as seed.ts does. Email links come from the inbox (Mailpit) and
// text codes from the table the send SMS hook writes (docker-compose.visual.yml).
import { createHmac } from "node:crypto";
import pg from "pg";
import type { APIRequestContext, Browser } from "playwright-core";
import { account, ok, session } from "./seed";

export const COACH008 = "coach@example.com";
/** 16 characters with a number, as the new rules need. */
export const PASSWORD008 = "squat-bench-2026";
export const PHONE008 = "+15550004821";
const BIO = "Strength coach. Powerlifting meets since 2015. I write simple, auto-regulated programs built around RPE.";

export async function textCode(databaseUrl: string, phone: string): Promise<string> {
  const db = new pg.Client({ connectionString: databaseUrl });
  await db.connect();
  try {
    const rows = await db.query<{ otp: string }>(
      "SELECT otp FROM testing.sms WHERE phone = $1 ORDER BY id DESC LIMIT 1",
      [phone.replace("+", "")],
    );
    if (!rows.rows[0]) throw new Error(`no text for ${phone}`);
    return rows.rows[0].otp;
  } finally {
    await db.end();
  }
}

/** The 6-digit code an authenticator app shows for `secret` now (RFC 6238). */
export function totp(secret: string): string {
  const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
  const bits = [...secret.replace(/=/g, "")].map((c) => alphabet.indexOf(c).toString(2).padStart(5, "0")).join("");
  const key = Buffer.from((bits.match(/.{8}/g) ?? []).map((b) => parseInt(b, 2)));
  const counter = Buffer.alloc(8);
  counter.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30_000)));
  const digest = createHmac("sha1", key).update(counter).digest();
  const offset = digest[19]! & 15;
  return String((digest.readUInt32BE(offset) & 0x7fffffff) % 1_000_000).padStart(6, "0");
}

export async function seed008(browser: Browser, base: string, databaseUrl: string) {
  const coach = await session(browser, base, "seed-coach008@example.com");
  await ok(coach, base, "POST", "/auth/logout", {});
  await account(coach, base, COACH008, PASSWORD008);
  await ok(coach, base, "POST", "/programs", { name: "Strength", unitSystem: "METRIC" });
  await coach.context.request.fetch(`${base}/api/account/profile`, {
    method: "PUT",
    headers: { "X-Requested-With": "pwr-bldr" },
    multipart: {
      data: JSON.stringify({
        handle: "coach", displayName: "Coach Rivera", bio: BIO, showReviews: true, featurePrograms: true,
        acceptTrainees: true, removePicture: false,
      }),
    },
  });
  await ok(coach, base, "POST", "/account/phone", { phone: PHONE008, currentPassword: PASSWORD008 });
  await ok(coach, base, "POST", "/account/phone/verify", { phone: PHONE008, code: await textCode(databaseUrl, PHONE008) });
  const app = (await ok(coach, base, "POST", "/account/two-factor", { type: "totp", currentPassword: PASSWORD008 })) as {
    methodId: string; challengeId: string; totp: { secret: string };
  };
  const { recoveryCodes } = (await ok(coach, base, "POST", `/account/two-factor/${app.methodId}/verify`, {
    challengeId: app.challengeId, code: totp(app.totp.secret),
  })) as { recoveryCodes: string[] };
  // Two of the ten codes are used, as drawn ("8 of 10").
  for (const recoveryCode of recoveryCodes.slice(0, 2)) {
    await ok(coach, base, "POST", "/auth/logout", {});
    await ok(coach, base, "POST", "/auth/login", { email: COACH008, password: PASSWORD008 });
    await ok(coach, base, "POST", "/auth/second-step/verify", { recoveryCode });
  }
  const db = new pg.Client({ connectionString: databaseUrl });
  await db.connect();
  await db.query(`UPDATE "User" SET "passwordChangedAt" = '2026-10-02T12:00:00Z' WHERE email = $1`, [COACH008]);
  await db.end();
  await coach.context.close();
  authenticatorApp = { methodId: app.methodId, secret: app.totp.secret };
}

/** The coach's second step, for the runner and the scenes that sign in or recover. */
let authenticatorApp: { methodId: string; secret: string } | undefined;

export async function passSecondStep(request: APIRequestContext) {
  if (!authenticatorApp) throw new Error("the seed set up no authenticator app");
  const { methodId, secret } = authenticatorApp;
  const asked = await request.post("/api/auth/second-step/challenge", { data: { methodId } });
  const { challengeId } = (await asked.json()) as { challengeId: string };
  const done = await request.post("/api/auth/second-step/verify", {
    data: { methodId, challengeId, code: totp(secret) },
  });
  if (!done.ok()) throw new Error(`second step → ${done.status()}`);
}
