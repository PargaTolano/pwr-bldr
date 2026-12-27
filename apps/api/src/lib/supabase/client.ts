// The Auth routes the API uses (008 research R2). Only the API talks to Auth.
// Nothing here logs: bodies carry passwords and tokens.

export class AuthError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

/** Auth did not answer, or answered that it is broken. Never treated as "no session" nor let in. */
export class AuthUnavailable extends Error {}

export interface AuthFactor {
  id: string;
  factor_type: "totp" | "phone" | "webauthn" | "recovery_code";
  status: "verified" | "unverified";
  friendly_name?: string;
  phone?: string;
  created_at: string;
}

export interface AuthUser {
  id: string;
  email: string;
  /** Without "+"; "" when there is none. */
  phone: string;
  email_confirmed_at?: string;
  /** A change waiting for its code. The phone has no "+". */
  new_email?: string;
  new_phone?: string;
  banned_until?: string;
  recovery_sent_at?: string;
  factors?: AuthFactor[];
  identities?: { identity_id: string; provider: string; identity_data: Record<string, unknown> }[] | null;
}

/** Only for a token Auth has just accepted. */
const claims = (token: string) =>
  JSON.parse(Buffer.from(token.split(".")[1]!, "base64url").toString()) as { aal?: string; session_id?: string };

export const assurance = (token: string) => claims(token).aal;
export const sessionId = (token: string) => claims(token).session_id ?? "";

export interface AuthSession {
  access_token: string;
  refresh_token: string;
  user: AuthUser;
}

export type LinkType = "signup" | "recovery" | "email_change_new";

export interface GeneratedLink extends AuthUser {
  hashed_token: string;
  email_otp: string;
}

interface Call {
  body?: unknown;
  /** The user's access token; the service key when missing. */
  token?: string;
}

async function call<T>(method: string, path: string, { body, token }: Call = {}): Promise<T> {
  const key = process.env.SUPABASE_SERVICE_KEY ?? "";
  let response: Response;
  try {
    response = await fetch(`${process.env.SUPABASE_AUTH_URL}${path}`, {
      method,
      // Hosted projects also expect the key as "apikey".
      headers: {
        apikey: key,
        Authorization: `Bearer ${token ?? key}`,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    throw new AuthUnavailable(`Auth did not answer ${method} ${path.split("?")[0]}: ${(error as Error).name}`);
  }
  const text = await response.text();
  let data: { error_code?: string; code?: unknown; msg?: string } | undefined;
  try {
    data = text ? JSON.parse(text) : undefined;
  } catch {
    throw new AuthUnavailable(`Auth answered ${response.status} without JSON`);
  }
  if (response.ok) return data as T;
  const code = data?.error_code ?? String(data?.code ?? "");
  if (response.status >= 500) throw new AuthUnavailable(`Auth answered ${response.status} (${code})`);
  throw new AuthError(response.status, code, data?.msg ?? "Auth refused the request");
}

const notFoundIsNull = <T>(promise: Promise<T>): Promise<T | null> =>
  promise.catch((error: unknown) => {
    if (error instanceof AuthError && error.status === 404) return null;
    throw error;
  });

export interface AdminUserInput {
  id?: string;
  email?: string;
  password?: string;
  password_hash?: string;
  email_confirm?: boolean;
  phone?: string;
  phone_confirm?: boolean;
  /** "876000h" blocks the account; "none" lifts it. */
  ban_duration?: string;
}

const admin = (id: string) => `/admin/users/${encodeURIComponent(id)}`;
const factor = (id: string) => `/factors/${encodeURIComponent(id)}`;

export const auth = {
  // Admin.
  createUser: (input: AdminUserInput) => call<AuthUser>("POST", "/admin/users", { body: input }),
  getUser: (id: string) => notFoundIsNull(call<AuthUser>("GET", admin(id))),
  listUsers: async (page = 1, perPage = 100) =>
    (await call<{ users: AuthUser[] }>("GET", `/admin/users?page=${page}&per_page=${perPage}`)).users,
  /** The user with exactly this email, confirmed or not. */
  findByEmail: async (email: string) =>
    (await call<{ users: AuthUser[] }>("GET", `/admin/users?per_page=100&filter=${encodeURIComponent(email)}`)).users.find(
      (user) => user.email.toLowerCase() === email.toLowerCase(),
    ) ?? null,
  updateUser: (id: string, input: AdminUserInput) => call<AuthUser>("PUT", admin(id), { body: input }),
  deleteUser: (id: string) => call<unknown>("DELETE", admin(id)),
  listFactors: (id: string) => call<AuthFactor[]>("GET", `${admin(id)}/factors`),
  updateFactor: (id: string, factorId: string, input: { phone?: string; friendly_name?: string }) =>
    call<unknown>("PUT", `${admin(id)}/factors/${encodeURIComponent(factorId)}`, { body: input }),
  deleteFactor: (id: string, factorId: string) =>
    call<unknown>("DELETE", `${admin(id)}/factors/${encodeURIComponent(factorId)}`),
  /** Returns the token and sends nothing; the API sends the email (R5). */
  generateLink: (input: { type: LinkType; email: string; password?: string; new_email?: string }) =>
    call<GeneratedLink>("POST", "/admin/generate_link", { body: input }),

  // Sessions.
  passwordGrant: (email: string, password: string) =>
    call<AuthSession>("POST", "/token?grant_type=password", { body: { email, password } }),
  refreshGrant: (refresh_token: string) =>
    call<AuthSession>("POST", "/token?grant_type=refresh_token", { body: { refresh_token } }),
  idTokenGrant: (input: { provider: "google"; id_token: string; nonce: string; link_identity?: boolean }, token?: string) =>
    call<AuthSession>("POST", "/token?grant_type=id_token", { body: input, token }),
  verify: (type: "signup" | "recovery" | "email_change", token_hash: string) =>
    call<AuthSession>("POST", "/verify", { body: { type, token_hash } }),
  verifyEmailCode: (email: string, code: string) =>
    call<AuthSession>("POST", "/verify", { body: { type: "email_change", email, token: code } }),
  verifyPhone: (type: "sms" | "phone_change", phone: string, code: string, token?: string) =>
    call<AuthSession>("POST", "/verify", { body: { type, phone, token: code }, token }),
  otp: (phone: string) => call<unknown>("POST", "/otp", { body: { phone, create_user: false } }),
  currentUser: (token: string) => call<AuthUser>("GET", "/user", { token }),
  updateMe: (token: string, input: { password?: string; phone?: string }) =>
    call<AuthUser>("PUT", "/user", { body: input, token }),
  unlinkIdentity: (token: string, identityId: string) =>
    call<unknown>("DELETE", `/user/identities/${encodeURIComponent(identityId)}`, { token }),
  logout: (token: string, scope: "local" | "others" | "global") =>
    call<void>("POST", `/logout?scope=${scope}`, { token }),

  // Second step.
  enrollFactor: (token: string, input: Record<string, unknown>) =>
    call<Record<string, unknown> & { id: string }>("POST", "/factors", { body: input, token }),
  challengeFactor: (token: string, id: string, input: Record<string, unknown> = {}) =>
    call<Record<string, unknown> & { id: string }>("POST", `${factor(id)}/challenge`, { body: input, token }),
  verifyFactor: (token: string, id: string, input: Record<string, unknown>) =>
    call<AuthSession>("POST", `${factor(id)}/verify`, { body: input, token }),
  unenrollFactor: (token: string, id: string) => call<unknown>("DELETE", factor(id), { token }),
  recoveryCodesStatus: (token: string) =>
    notFoundIsNull(call<{ id: string; total: number; remaining: number }>("GET", "/factors/recovery-codes", { token })),
  generateRecoveryCodes: (token: string) =>
    call<{ id: string; codes: string[] }>("POST", "/factors/recovery-codes", { body: {}, token }),
  verifyRecoveryCode: (token: string, code: string) =>
    call<AuthSession>("POST", "/factors/recovery-codes/verify", { body: { code }, token }),
  regenerateRecoveryCodes: (token: string) =>
    call<{ id: string; codes: string[] }>("POST", "/factors/recovery-codes/regenerate", { body: {}, token }),
};
