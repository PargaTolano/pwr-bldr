// Google's redirect flow, run by the API so that it can decide what a Google account may do before
// Auth sees it (008 research R7). Nothing here logs: codes and tokens pass through.
import { createHash, randomBytes } from "node:crypto";
import { createRemoteJWKSet, type JWTVerifyGetKey, jwtVerify } from "jose";

/** What one trip to Google must remember, kept in the `pb_google` cookie. */
export interface GoogleSecrets {
  state: string;
  nonce: string;
  verifier: string;
}

const random = () => randomBytes(32).toString("base64url");
const sha256 = (value: string) => createHash("sha256").update(value);

export const newSecrets = (): GoogleSecrets => ({ state: random(), nonce: random(), verifier: random() });

export const redirectUri = () => `${process.env.APP_URL ?? "http://localhost:5173"}/api/auth/google/callback`;

/** Google gets the hash of the nonce; Auth later gets the nonce itself and hashes it to compare. */
export function googleUrl({ state, nonce, verifier }: GoogleSecrets): string {
  const query = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID ?? "",
    redirect_uri: redirectUri(),
    response_type: "code",
    scope: "openid email",
    state,
    nonce: sha256(nonce).digest("hex"),
    code_challenge: sha256(verifier).digest("base64url"),
    code_challenge_method: "S256",
    prompt: "select_account",
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${query}`;
}

/** The two calls to Google, replaced in tests. */
export const googleClient: { keys: JWTVerifyGetKey; exchange: (code: string, verifier: string) => Promise<string> } = {
  keys: createRemoteJWKSet(new URL("https://www.googleapis.com/oauth2/v3/certs")),
  async exchange(code, verifier) {
    const response = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID ?? "",
        client_secret: process.env.GOOGLE_CLIENT_SECRET ?? "",
        redirect_uri: redirectUri(),
        grant_type: "authorization_code",
        code_verifier: verifier,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    const { id_token } = (await response.json()) as { id_token?: string };
    if (!response.ok || !id_token) throw new Error(`Google refused the code (${response.status})`);
    return id_token;
  },
};

export interface GoogleIdentity {
  idToken: string;
  sub: string;
  /** Lower case; null unless Google has verified it. */
  email: string | null;
}

/** Exchanges the code and checks the token's signature, issuer, audience and nonce. Throws when any fails. */
export async function googleIdentity(code: string, { nonce, verifier }: GoogleSecrets): Promise<GoogleIdentity> {
  const idToken = await googleClient.exchange(code, verifier);
  const { payload } = await jwtVerify(idToken, googleClient.keys, {
    issuer: ["https://accounts.google.com", "accounts.google.com"],
    audience: process.env.GOOGLE_CLIENT_ID,
    requiredClaims: ["sub", "exp"],
  });
  if (payload.nonce !== sha256(nonce).digest("hex")) throw new Error("The token has another nonce");
  const verified = payload.email_verified === true && typeof payload.email === "string";
  return { idToken, sub: payload.sub!, email: verified ? (payload.email as string).toLowerCase() : null };
}
