import { randomBytes } from "node:crypto";
import { verify } from "@node-rs/argon2";
import { Prisma, prisma, type User } from "../../db";
import { badRequest, coded, conflict, unauthorized, wait } from "../../middleware/errorHandler";
import { sendMail } from "../../lib/mail/mailer";
import { confirmEmail } from "../../lib/mail/messages";
import { isBreached } from "../../lib/security/breach";
import { limits } from "../../lib/security/limits";
import { auth, AuthError, type AuthSession, type AuthUser } from "../../lib/supabase/client";
import type { AuthConfig, LoginInput, RegisterInput, SecondStep, SessionUser } from "./schema";

const BAD_CREDENTIALS = "Email or password is incorrect.";

const sessionUser = (user: User): SessionUser => ({
  id: user.id,
  email: user.email,
  handle: user.handle,
  displayName: user.displayName,
  pictureUrl: user.picture ? `/api/uploads/profiles/${user.id}/${user.picture}` : null,
});

// ---- Our row for an Auth user ----

/** The email before the last "@", with the lowest free number from 2 when it is taken (R14). */
export async function freeHandle(email: string): Promise<string> {
  const base = email.slice(0, email.lastIndexOf("@"));
  const rows = await prisma.user.findMany({
    where: { handle: { startsWith: base, mode: "insensitive" } },
    select: { handle: true },
  });
  const taken = new Set(rows.map((row) => row.handle.toLowerCase()));
  if (!taken.has(base.toLowerCase())) return base;
  let n = 2;
  while (taken.has(`${base}${n}`.toLowerCase())) n++;
  return `${base}${n}`;
}

/** Finds or creates the row of a confirmed Auth user. Null when the email belongs to another id. */
export async function ensureUser(authUser: AuthUser): Promise<User | null> {
  const email = authUser.email.toLowerCase();
  // Two accounts that need the same handle can arrive together: try the next one.
  for (let attempt = 0; attempt < 5; attempt++) {
    const existing = await prisma.user.findUnique({ where: { id: authUser.id } });
    if (existing) return existing;
    if (await prisma.user.findUnique({ where: { email } })) return null;
    try {
      return await prisma.user.create({
        data: { id: authUser.id, email, handle: await freeHandle(email), authLinkedAt: new Date() },
      });
    } catch (error) {
      if (!(error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002")) throw error;
    }
  }
  throw new Error(`No free handle for user ${authUser.id}`);
}

/** Repairs a change of email or phone that was interrupted between the two systems (R3). */
export async function syncContact(user: User, authUser: AuthUser) {
  const email = authUser.email ? authUser.email.toLowerCase() : user.email;
  const phone = authUser.phone ? `+${authUser.phone.replace(/^\+/, "")}` : null;
  if (email === user.email && phone === user.phone) return;
  try {
    await prisma.user.update({ where: { id: user.id }, data: { email, phone } });
  } catch (error) {
    console.error(`Could not copy the contact of user ${user.id}: ${(error as Error).message}`);
  }
}

// ---- Registration (R6) ----

export const authConfig = (): AuthConfig => ({
  google: process.env.GOOGLE_ENABLED === "true",
  sms: process.env.SMS_ENABLED === "true",
});

const EMAIL_TAKEN = "This email is already in use.";
const signupKey = (email: string) => `signup:${email}`;
const resendAt = () => new Date(Date.now() + 60_000).toISOString();

export async function assertNotBreached(password: string) {
  if (await isBreached(password)) {
    throw badRequest("Please check the highlighted fields.", {
      password: ["This password was found in a known data breach. Choose another."],
    });
  }
}

/** Our table is checked: it also holds deleted accounts (R-14). */
const hasAccount = async (email: string) =>
  !!(await prisma.user.findFirst({ where: { email: { equals: email, mode: "insensitive" } }, select: { id: true } }));

async function sendConfirmation(email: string, password: string) {
  const link = await auth.generateLink({ type: "signup", email, password });
  limits.messageSent(signupKey(email));
  await sendMail(email, confirmEmail(link.hashed_token));
}

export async function register({ email, password }: RegisterInput) {
  await assertNotBreached(password);
  if (await hasAccount(email)) throw conflict(EMAIL_TAKEN);
  const seconds = limits.messageWait(signupKey(email));
  if (seconds) throw wait(seconds);
  // An unconfirmed registration is not an account: replace it, so this password is the one that counts.
  const pending = await auth.findByEmail(email);
  if (pending) {
    if (pending.email_confirmed_at) throw conflict(EMAIL_TAKEN);
    await auth.deleteUser(pending.id);
  }
  await sendConfirmation(email, password);
  return { email, resendAt: resendAt() };
}

/** Says nothing about whether there was anything to send. */
export async function resendConfirmation(email: string) {
  if (limits.messageWait(signupKey(email)) || (await hasAccount(email))) return;
  const pending = await auth.findByEmail(email);
  // Only for a waiting registration: for an unknown email, Auth would create an account.
  if (!pending || pending.email_confirmed_at) return;
  // Auth ignores the password for a user it already has.
  await sendConfirmation(email, `${randomBytes(24).toString("base64url")}-1`);
}

const LINK_EXPIRED = () => coded(400, "link_expired", "This link has expired.");

export async function confirm(token: string) {
  let session: AuthSession;
  try {
    session = await auth.verify("signup", token);
  } catch (error) {
    if (error instanceof AuthError) throw LINK_EXPIRED();
    throw error;
  }
  const user = await ensureUser(session.user);
  if (!user || user.deletedAt) throw LINK_EXPIRED();
  return {
    tokens: { access: session.access_token, refresh: session.refresh_token },
    user: sessionUser(user),
  };
}

// ---- Login ----

const verifiedFactors = (authUser: AuthUser) =>
  (authUser.factors ?? []).filter((f) => f.status === "verified" && f.factor_type !== "recovery_code");

export const hasSecondStep = (authUser: AuthUser) => verifiedFactors(authUser).length > 0;

async function secondStep(session: AuthSession, user: User): Promise<SecondStep> {
  const codes = await auth.recoveryCodesStatus(session.access_token).catch((error) => {
    if (error instanceof AuthError) return null;
    throw error;
  });
  return {
    methods: verifiedFactors(session.user).map((f) => ({
      id: f.id,
      type: f.factor_type === "phone" ? "sms" : (f.factor_type as "totp" | "webauthn"),
    })),
    recoveryCodes: (codes?.remaining ?? 0) > 0,
    phone: user.phone ? `•••• ${user.phone.slice(-4)}` : null,
  };
}

/**
 * A user the move left behind, with their right password. The old hash only chooses the message:
 * it never signs anyone in (FR-084).
 */
async function isStuck(input: LoginInput): Promise<boolean> {
  const users = await prisma.user.findMany({
    where: { email: { equals: input.email, mode: "insensitive" }, authLinkedAt: null, deletedAt: null },
    select: { passwordHash: true },
  });
  for (const { passwordHash } of users) {
    if (passwordHash && (await verify(passwordHash, input.password))) return true;
  }
  return false;
}

export async function login(input: LoginInput, address: string) {
  const session = await limits.password<AuthSession | "unconfirmed" | null>(input.email, address, async () => {
    try {
      return { right: true, value: await auth.passwordGrant(input.email, input.password) };
    } catch (error) {
      if (!(error instanceof AuthError)) throw error;
      // Auth says this only when the password was right.
      if (error.code === "email_not_confirmed") return { right: true, value: "unconfirmed" };
      // Unknown email, wrong password and deleted (blocked) account are told apart by nobody.
      return { right: false, value: null };
    }
  });
  if (session === "unconfirmed") {
    throw coded(403, "email_not_confirmed", "Confirm your email before you log in.");
  }
  if (!session) {
    if (await isStuck(input)) {
      throw coded(403, "account_not_moved", "Your account needs attention before you can log in.");
    }
    throw unauthorized(BAD_CREDENTIALS);
  }
  const user = await ensureUser(session.user);
  if (!user || user.deletedAt) throw unauthorized(BAD_CREDENTIALS);
  return {
    tokens: { access: session.access_token, refresh: session.refresh_token },
    body: hasSecondStep(session.user)
      ? { secondStep: await secondStep(session, user) }
      : { user: sessionUser(user) },
  };
}

export async function logout(accessToken: string) {
  try {
    await auth.logout(accessToken, "local");
  } catch (error) {
    // Already ended: the cookies are cleared anyway.
    if (!(error instanceof AuthError)) throw error;
  }
}

export async function currentUser(id: string): Promise<SessionUser> {
  const user = await prisma.user.findFirst({ where: { id, deletedAt: null } });
  if (!user) throw unauthorized();
  return sessionUser(user);
}


// ---- Moving existing users (R13) ----

const BLOCKED = "876000h";

export interface MoveResult {
  moved: number;
  /** Linked before this run. */
  linked: number;
  failed: { id: string; reason: string }[];
}

/** Creates the user in Auth with the same id, hash and confirmed email. Never sends a password to an existing one. */
async function move(user: User) {
  const email = user.email.toLowerCase();
  const existing = await auth.getUser(user.id);
  if (existing) {
    if (existing.email.toLowerCase() !== email) throw new Error("this id already exists with another email");
    if (user.deletedAt) await auth.updateUser(user.id, { ban_duration: BLOCKED });
  } else {
    if (!user.passwordHash) throw new Error("no password to move");
    await auth.createUser({
      id: user.id,
      email,
      password_hash: user.passwordHash,
      email_confirm: true,
      ...(user.deletedAt ? { ban_duration: BLOCKED } : {}),
    });
  }
  await prisma.user.update({ where: { id: user.id }, data: { email, authLinkedAt: new Date() } });
}

/** Finishes a deletion that was interrupted before Auth was told (R15). */
async function block(user: User) {
  const existing = await auth.getUser(user.id);
  if (!existing || (existing.banned_until && new Date(existing.banned_until) > new Date())) return;
  await auth.updateUser(user.id, { ban_duration: BLOCKED });
}

/** Safe to run again: it moves who is left, and one failure does not stop the others (FR-040). */
export async function moveUsers(): Promise<MoveResult> {
  const users = await prisma.user.findMany({ orderBy: [{ createdAt: "asc" }, { id: "asc" }] });
  const sameEmail = new Map<string, number>();
  for (const user of users) {
    const email = user.email.toLowerCase();
    sameEmail.set(email, (sameEmail.get(email) ?? 0) + 1);
  }
  const result: MoveResult = { moved: 0, linked: 0, failed: [] };
  for (const user of users) {
    try {
      if (user.authLinkedAt) {
        result.linked++;
        if (user.deletedAt) await block(user);
        continue;
      }
      if (sameEmail.get(user.email.toLowerCase())! > 1) {
        throw new Error("another user has the same email ignoring case");
      }
      await move(user);
      result.moved++;
    } catch (error) {
      result.failed.push({ id: user.id, reason: (error as Error).message });
    }
  }
  if (!(await prisma.user.count({ where: { authLinkedAt: null } }))) {
    await prisma.user.updateMany({ where: { passwordHash: { not: null } }, data: { passwordHash: null } });
  }
  return result;
}
