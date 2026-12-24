// Stands in for Google and for Auth's id_token grant, which only accepts Google's real signature
// (008 research R7). The API's own checks of the token run as they are.
import { createHash, randomUUID } from "node:crypto";
import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import type request from "supertest";
import { vi } from "vitest";
import { auth, type AuthSession } from "../src/lib/supabase/client";
import { googleClient } from "../src/lib/supabase/google";
import { PASSWORD, prisma } from "./helpers";

const { publicKey, privateKey } = await generateKeyPair("RS256");
const keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(publicKey)), kid: "test", alg: "RS256" }] });

export interface GoogleAccount {
  sub: string;
  email: string;
  email_verified?: boolean;
}

/** A session for a user without using a password. */
async function sessionFor(email: string): Promise<AuthSession> {
  const link = await auth.generateLink({ type: "magiclink" as never, email });
  return auth.verify("magiclink" as never, link.hashed_token);
}

async function addIdentity(userId: string, sub: string, email: string) {
  await prisma.$executeRawUnsafe(
    `INSERT INTO auth.identities (provider_id, user_id, identity_data, provider, created_at, updated_at)
     VALUES ($1, $2::uuid, $3::jsonb, 'google', now(), now())`,
    sub,
    userId,
    JSON.stringify({ sub, email, email_verified: true }),
  );
}

/** What the last exchange and grant saw. */
export const seen = { tokenNonce: "", grantNonce: "", grants: 0 };

/** The grant as Auth does it: by identity first, else it links an account with the same email, else creates one. */
async function grant(input: { id_token: string; nonce: string; link_identity?: boolean }, token?: string) {
  seen.grants++;
  seen.grantNonce = input.nonce;
  const claims = JSON.parse(Buffer.from(input.id_token.split(".")[1]!, "base64url").toString()) as GoogleAccount;
  const [known] = await prisma.$queryRawUnsafe<{ user_id: string }[]>(
    "SELECT user_id::text FROM auth.identities WHERE provider = 'google' AND provider_id = $1",
    claims.sub,
  );
  if (input.link_identity) {
    const me = await auth.currentUser(token!);
    await addIdentity(me.id, claims.sub, claims.email);
    return sessionFor(me.email);
  }
  if (known) return sessionFor((await auth.getUser(known.user_id))!.email);
  const user =
    (await auth.findByEmail(claims.email)) ?? (await auth.createUser({ email: claims.email, email_confirm: true }));
  await addIdentity(user.id, claims.sub, claims.email);
  return sessionFor(user.email);
}

interface Options {
  purpose?: "login" | "link" | "confirm";
  action?: string;
  popup?: boolean;
  returnTo?: string;
  /** Sent back instead of the real values, to check they are refused. */
  state?: string;
  nonce?: string;
}

/** Goes to Google and comes back as `account`, with the cookies of `agent`. Returns the callback's answer. */
export async function google(agent: ReturnType<typeof request.agent>, account: GoogleAccount, options: Options = {}) {
  const query = new URLSearchParams({
    purpose: options.purpose ?? "login",
    returnTo: options.returnTo ?? "/login",
    ...(options.popup ? { popup: "1" } : {}),
    ...(options.action ? { action: options.action } : {}),
  });
  // Linking starts with a request that carries the password; the others are plain visits.
  const link = options.purpose === "link";
  const start = link
    ? await agent.post("/api/account/google").send({ currentPassword: PASSWORD })
    : await agent.get(`/api/auth/google?${query}`);
  if (start.status !== (link ? 200 : 302)) return start;
  const url = new URL(link ? start.body.url : start.headers.location!);
  seen.tokenNonce = options.nonce ?? url.searchParams.get("nonce")!;
  const idToken = await new SignJWT({ email_verified: true, ...account, nonce: seen.tokenNonce })
    .setProtectedHeader({ alg: "RS256", kid: "test" })
    .setIssuer("https://accounts.google.com")
    .setAudience("test-client")
    .setIssuedAt()
    .setExpirationTime("5m")
    .sign(privateKey);
  vi.spyOn(googleClient, "exchange").mockResolvedValue(idToken);
  return agent.get(`/api/auth/google/callback?code=c&state=${options.state ?? url.searchParams.get("state")}`);
}

export function fakeGoogle() {
  googleClient.keys = keys;
  seen.grants = 0;
  vi.spyOn(auth, "idTokenGrant").mockImplementation(grant);
}

export const googleAccount = (email: string): GoogleAccount => ({ sub: randomUUID(), email });

export const sha256 = (value: string) => createHash("sha256").update(value).digest("hex");
