import { createHash, randomBytes } from "node:crypto";
import { verify } from "@node-rs/argon2";
import { maskPhone } from "@pwr-bldr/shared";
import { Prisma, prisma, type Tx, type User } from "../../db";
import { badRequest, coded, conflict, HttpError, notFound, unauthorized, wait } from "../../middleware/errorHandler";
import { type Confirmation, confirmIdentity, newConfirmation } from "../../lib/security/confirm";
import { sendAlert, sendMail } from "../../lib/mail/mailer";
import {
  alert,
  confirmEmail,
  emailCode,
  removalConfirmEmail,
  removalStartedEmail,
  resetEmail,
} from "../../lib/mail/messages";
import { isBreached } from "../../lib/security/breach";
import { limits } from "../../lib/security/limits";
import {
  assurance,
  auth,
  type AuthFactor,
  AuthError,
  type AuthSession,
  type AuthUser,
  sessionId,
} from "../../lib/supabase/client";
import type { Tokens } from "../../lib/supabase/cookies";
import { type GoogleIdentity, type GoogleSecrets, googleIdentity, googleUrl, newSecrets } from "../../lib/supabase/google";
import {
  checkPicture,
  pictureUrl,
  profilePictureDir,
  removeProfilePicture,
  saveProfilePicture,
} from "../../lib/uploads/images";
import { publicHandle, userByHandle } from "../../lib/publicHandle";
import { endCoachingForDeletedAccount, profileCoaching } from "../coaching/service";
import { featuredPrograms } from "../hub/service";
import {
  type AuthConfig,
  type ChangePasswordData,
  type ConfirmAction,
  type GoogleQuery,
  HANDLE_DAYS,
  HANDLE_RULE,
  type LoginInput,
  NEW_HANDLE,
  type Profile,
  type ProfileInput,
  type PublicProfile,
  type Recovery,
  type RegisterInput,
  type SecondStep,
  type SecondStepChallenge,
  type SecondStepProof,
  type Security,
  type SessionUser,
  type TwoFactorProof,
  type TwoFactorSetup,
  type TwoFactorType,
} from "./schema";

const BAD_CREDENTIALS = "Email or password is incorrect.";

const sessionUser = (user: User): SessionUser => ({
  id: user.id,
  email: user.email,
  handle: user.handle,
  displayName: user.displayName,
  pictureUrl: pictureUrl(user),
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
export async function ensureUser(
  authUser: AuthUser,
  /** How a new row differs from one registered with a password. */
  extra: { googleSub?: string; primaryMethod?: "GOOGLE"; hasPassword?: boolean } = {},
): Promise<User | null> {
  const email = authUser.email.toLowerCase();
  // Two accounts that need the same handle can arrive together: try the next one.
  for (let attempt = 0; attempt < 5; attempt++) {
    const existing = await prisma.user.findUnique({ where: { id: authUser.id } });
    if (existing) return existing;
    if (await prisma.user.findUnique({ where: { email } })) return null;
    try {
      return await prisma.user.create({
        data: { ...extra, id: authUser.id, email, handle: await freeHandle(email), authLinkedAt: new Date() },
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

/** True for a session that has the password but not the second step its account asks for. */
const owesSecondStep = (authUser: AuthUser, accessToken: string) =>
  hasSecondStep(authUser) && assurance(accessToken) !== "aal2";

const methodType = (factor: AuthFactor): TwoFactorType =>
  factor.factor_type === "phone" ? "sms" : (factor.factor_type as "totp" | "webauthn");

async function secondStep(session: AuthSession, user: User): Promise<SecondStep> {
  const codes = await auth.recoveryCodesStatus(session.access_token).catch((error) => {
    if (error instanceof AuthError) return null;
    throw error;
  });
  return {
    methods: verifiedFactors(session.user).map((f) => ({ id: f.id, type: methodType(f) })),
    recoveryCodes: (codes?.remaining ?? 0) > 0,
    phone: user.phone ? maskPhone(user.phone) : null,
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
  const authUser = await applyDueRemoval(session.user);
  return {
    tokens: { access: session.access_token, refresh: session.refresh_token },
    body: hasSecondStep(authUser)
      ? { secondStep: await secondStep({ ...session, user: authUser }, user) }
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


// ---- Profile ----

/** When the handle may change again. The one given by the system does not count (FR-016). */
function handleChangeableAt({ handleChangedAt }: User): Date | null {
  if (!handleChangedAt) return null;
  const at = new Date(handleChangedAt.getTime() + HANDLE_DAYS * 24 * HOUR);
  return at > new Date() ? at : null;
}

/** No contact details: what the public profile may show comes from here (FR-054). */
const profile = (user: User): Profile => ({
  handle: user.handle,
  handleChangeableAt: handleChangeableAt(user)?.toISOString() ?? null,
  displayName: user.displayName,
  bio: user.bio,
  pictureUrl: pictureUrl(user),
  showReviews: user.showReviews,
  featurePrograms: user.featurePrograms,
  acceptTrainees: user.acceptTrainees,
});

const fieldError = (status: number, field: string, message: string) =>
  new HttpError(status, message, { [field]: [message] });
const HANDLE_TAKEN = "This handle is taken.";

async function activeUser(id: string): Promise<User> {
  const user = await prisma.user.findFirst({ where: { id, deletedAt: null } });
  if (!user) throw unauthorized();
  return user;
}

export async function getProfile(id: string): Promise<Profile> {
  return profile(await activeUser(id));
}

function checkNewHandle(user: User, handle: string) {
  if (!NEW_HANDLE.test(handle)) throw fieldError(400, "handle", HANDLE_RULE);
  const at = handleChangeableAt(user);
  if (at) {
    const date = at.toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" });
    throw fieldError(400, "handle", `You can change your handle again on ${date}.`);
  }
}

/** Everything or nothing (FR-021). The unique index on `lower(handle)` settles who gets a handle. */
export async function updateProfile(id: string, input: ProfileInput, upload?: Buffer): Promise<Profile> {
  const user = await activeUser(id);
  const { removePicture, ...fields } = input;
  const changed = input.handle !== user.handle;
  if (changed) checkNewHandle(user, input.handle);
  const checked = upload ? checkPicture(upload) : null;
  if (checked && "problem" in checked) throw fieldError(400, "picture", checked.problem);
  const added = checked ? await saveProfilePicture(id, checked.image) : null;
  let saved: User;
  try {
    saved = await prisma.user.update({
      where: { id },
      data: {
        ...fields,
        ...(changed ? { handleChangedAt: new Date() } : {}),
        ...(added ? { picture: added } : removePicture ? { picture: null } : {}),
      },
    });
  } catch (error) {
    if (added) await removeProfilePicture(id, added);
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw fieldError(409, "handle", HANDLE_TAKEN);
    }
    throw error;
  }
  if (user.picture && user.picture !== saved.picture) await removeProfilePicture(id, user.picture);
  return profile(saved);
}

/** The folder of a user's current picture, for anyone signed in. */
export async function findProfilePicture(userId: string, file: string): Promise<string> {
  const found = /^[0-9a-f-]{36}$/i.test(userId)
    ? await prisma.user.findFirst({ where: { id: userId, picture: file }, select: { id: true } })
    : null;
  if (!found) throw notFound();
  return profilePictureDir(found.id);
}

// ---- Recovery (R10) ----

/** What was typed, already checked: it chooses the account and the limits, never the answer. */
type Contact = { email: string } | { phone: string };

/** The tokens of a session opened by a link or a code. It does not sign anyone in (R10). */
export interface RecoverySession extends Tokens {
  /** When the link or code stops working, in ms. */
  end: number;
}

const HOUR = 60 * 60_000;
const typedKey = (to: Contact) => ("email" in to ? to.email : to.phone);
const accountKey = (user: User) => `recovery-account:${user.id}`;
const WRONG_CODE = "That code is not right, or it has expired. Check it or send a new one.";
const wrongCode = () => new HttpError(400, WRONG_CODE, { code: [WRONG_CODE] }, "link_expired");

/** Only an active, moved account is ever written to. */
const findForRecovery = (to: Contact) =>
  prisma.user.findFirst({ where: { ...to, deletedAt: null, authLinkedAt: { not: null } } });

const pending = new Set<Promise<void>>();
/** Resolves when the work left after the answers is done. For tests. */
export const recoverySettled = () => Promise.all(pending).then(() => undefined);

async function deliver(to: Contact, channel: "email" | "sms") {
  const user = await findForRecovery(to);
  if (!user || (channel === "sms" && !user.phone)) return;
  // A second counter per account stops the sending without changing the answer (R16).
  if (limits.messageWait(accountKey(user))) return;
  limits.messageSent(accountKey(user));
  if (channel === "sms") {
    await auth.otp(user.phone!);
  } else {
    const link = await auth.generateLink({ type: "recovery", email: user.email });
    await sendMail(user.email, resetEmail(link.hashed_token));
  }
}

/** Answers before looking for the account, so neither words nor time show whether it exists (FR-062). */
export function requestRecovery(to: Contact, channel: "email" | "sms") {
  if (channel === "sms" && !authConfig().sms) {
    throw coded(409, "not_configured", "Text messages are not available on this server.");
  }
  const key = `recovery:${typedKey(to)}`;
  const seconds = limits.messageWait(key);
  if (seconds) throw wait(seconds);
  limits.messageSent(key);
  const work: Promise<void> = deliver(to, channel)
    .catch((error: Error) => console.error(`Could not send a recovery ${channel}: ${error.message}`))
    .finally(() => pending.delete(work));
  pending.add(work);
  return { resendAt: resendAt() };
}

/** The account of a recovery session that Auth still accepts. */
async function recovering(session: RecoverySession | null) {
  if (!session || session.end <= Date.now()) throw LINK_EXPIRED();
  let authUser: AuthUser;
  try {
    authUser = await auth.currentUser(session.access);
  } catch (error) {
    if (error instanceof AuthError) throw LINK_EXPIRED();
    throw error;
  }
  const user = await prisma.user.findFirst({ where: { id: authUser.id, deletedAt: null } });
  if (!user) throw LINK_EXPIRED();
  return { user, authUser: await applyDueRemoval(authUser), session };
}

async function describeRecovery(session: RecoverySession, user: User, authUser: AuthUser): Promise<Recovery> {
  const needed = owesSecondStep(authUser, session.access);
  return {
    email: user.email,
    expiresAt: new Date(session.end).toISOString(),
    ...(needed
      ? { secondStep: await secondStep({ access_token: session.access, refresh_token: session.refresh, user: authUser }, user) }
      : {}),
  };
}

export async function openRecovery(token: string) {
  let opened: AuthSession;
  try {
    opened = await auth.verify("recovery", token);
  } catch (error) {
    if (error instanceof AuthError) throw LINK_EXPIRED();
    throw error;
  }
  const sent = Date.parse(opened.user.recovery_sent_at ?? "");
  const session = {
    access: opened.access_token,
    refresh: opened.refresh_token,
    end: (Number.isNaN(sent) ? Date.now() : sent) + HOUR,
  };
  const { user, authUser } = await recovering(session);
  return { session, body: await describeRecovery(session, user, authUser) };
}

export async function currentRecovery(cookie: RecoverySession | null) {
  const { user, authUser, session } = await recovering(cookie);
  return describeRecovery(session, user, authUser);
}

/** Ends the other sessions and sends the alert (FR-066, FR-082). */
async function savePassword(accessToken: string, user: User, password: string) {
  try {
    await auth.updateMe(accessToken, { password });
  } catch (error) {
    // Choosing the password the account already has is not a failure.
    if (!(error instanceof AuthError && error.code === "same_password")) throw error;
  }
  await auth.logout(accessToken, "others");
  // A user without a password had no email identity: this creates it (R8).
  if (!user.hasPassword) await auth.updateUser(user.id, { email: user.email, email_confirm: true });
  await prisma.user.update({ where: { id: user.id }, data: { hasPassword: true, passwordChangedAt: new Date() } });
  await sendAlert(user.email, alert(user.hasPassword ? "Your password was changed" : "A password was set for your account"));
}

async function storePassword(session: RecoverySession, user: User, authUser: AuthUser, password: string) {
  // Before the password is stored (FR-067).
  if (owesSecondStep(authUser, session.access)) throw SECOND_STEP();
  await savePassword(session.access, user, password);
  return { tokens: { access: session.access, refresh: session.refresh }, user: sessionUser(user) };
}

export async function recoverPassword(cookie: RecoverySession | null, password: string) {
  const { user, authUser, session } = await recovering(cookie);
  await assertNotBreached(password);
  return storePassword(session, user, authUser, password);
}

/** The code and the password together. `hold` keeps the session when a second step is still needed. */
export async function recoverByCode(
  { to, code, password }: { to: Contact; code: string; password: string },
  hold: (session: RecoverySession) => void,
) {
  const key = `recovery-code:${typedKey(to)}`;
  const seconds = limits.codeWait(key);
  if (seconds) throw wait(seconds);
  // Before the code is used up.
  await assertNotBreached(password);
  const account = await findForRecovery(to);
  const failed = () => {
    limits.wrongCode(key);
    if (account) limits.wrongCode(accountKey(account));
    return wrongCode();
  };
  if (!account?.phone || limits.codeWait(accountKey(account))) throw failed();
  let opened: AuthSession;
  try {
    opened = await auth.verifyPhone("sms", account.phone, code);
  } catch (error) {
    if (error instanceof AuthError) throw failed();
    throw error;
  }
  if (opened.user.id !== account.id) throw failed();
  const session = { access: opened.access_token, refresh: opened.refresh_token, end: Date.now() + HOUR };
  hold(session);
  return storePassword(session, account, await applyDueRemoval(opened.user), password);
}

// ---- Security ----

/** The signed-in request that asks for a change. */
export interface Asker {
  userId: string;
  accessToken: string;
  authUser: AuthUser;
}

const googleIdentityOf = (authUser: AuthUser) => authUser.identities?.find((i) => i.provider === "google");

export async function getSecurity({ userId, accessToken, authUser: before }: Asker): Promise<Security> {
  const user = await activeUser(userId);
  const authUser = await applyDueRemoval(before);
  const factors = verifiedFactors(authUser);
  const methods = (type: "totp" | "phone" | "webauthn") =>
    factors
      .filter((f) => f.factor_type === type)
      .map((f) => ({ id: f.id, name: f.friendly_name ?? "", createdAt: f.created_at }));
  const [codes, removal] = await Promise.all([
    factors.length ? auth.recoveryCodesStatus(accessToken) : null,
    prisma.twoFactorRemoval.findFirst({ where: pendingRemoval(userId), select: { removeAt: true } }),
  ]);
  const googleEmail = googleIdentityOf(authUser)?.identity_data.email;
  return {
    email: user.email,
    phone: user.phone ? maskPhone(user.phone) : null,
    methods: {
      email: {
        primary: user.primaryMethod === "EMAIL",
        set: user.hasPassword,
        changedAt: user.passwordChangedAt?.toISOString() ?? null,
      },
      google: {
        primary: user.primaryMethod === "GOOGLE",
        linked: !!user.googleSub,
        email: user.googleSub && typeof googleEmail === "string" ? googleEmail : null,
      },
    },
    twoFactor: {
      totp: methods("totp"),
      sms: methods("phone"),
      webauthn: methods("webauthn"),
      recoveryCodesLeft: codes?.remaining ?? null,
      removalAt: removal?.removeAt?.toISOString() ?? null,
    },
  };
}

/** What a sensitive change needs to confirm who is asking (R11). */
export interface Proof {
  currentPassword?: string;
  confirmation: Confirmation | null;
  address: string;
}

const confirmAsker = (user: User, asker: Asker, action: ConfirmAction, proof: Proof) =>
  confirmIdentity(user, { ...proof, action, sessionId: sessionId(asker.accessToken) });

export async function changePassword(asker: Asker, { password }: ChangePasswordData, proof: Proof) {
  const user = await activeUser(asker.userId);
  // Before the confirmation, which works once.
  await assertNotBreached(password);
  await confirmAsker(user, asker, "password", proof);
  await savePassword(asker.accessToken, user, password);
}

export const LAST_METHOD = "You need at least one way to sign in.";

export async function unlinkGoogle(asker: Asker, proof: Proof) {
  const user = await activeUser(asker.userId);
  if (!user.googleSub) return;
  if (!user.hasPassword) throw conflict(LAST_METHOD);
  await confirmAsker(user, asker, "unlink-google", proof);
  const identity = googleIdentityOf(asker.authUser);
  if (identity) await auth.unlinkIdentity(asker.accessToken, identity.identity_id);
  // Auth may take the email of the identity that stays: keep the account's own (R8).
  await auth.updateUser(user.id, { email: user.email, email_confirm: true });
  await prisma.user.update({ where: { id: user.id }, data: { googleSub: null, primaryMethod: "EMAIL" } });
  await sendAlert(user.email, alert("Google was unlinked from your account"));
}

// ---- Contact details (US6) ----

const PHONE_TAKEN = "This phone number is already in use.";
const emailChangeKey = (id: string) => `email-change:${id}`;
const phoneChangeKey = (id: string) => `phone-change:${id}`;
const digits = (phone: string) => phone.replace(/^\+/, "");

/** Before the confirmation, which works once. */
function assertMayMessage(key: string) {
  const seconds = limits.messageWait(key);
  if (seconds) throw wait(seconds);
}

async function assertEmailFree(email: string) {
  if (await hasAccount(email)) throw fieldError(409, "email", EMAIL_TAKEN);
}

/** Our table is checked: it also holds deleted accounts (R-14). */
async function assertPhoneFree(phone: string, userId: string) {
  if (await prisma.user.findFirst({ where: { phone, id: { not: userId } }, select: { id: true } })) {
    throw fieldError(409, "phone", PHONE_TAKEN);
  }
}

/** Sends a code to the new address. The account keeps its email until the code comes back (FR-051). */
export async function startEmailChange(asker: Asker, email: string, proof: Proof) {
  const user = await activeUser(asker.userId);
  if (email === user.email) throw fieldError(400, "email", "This is already your email.");
  await assertEmailFree(email);
  const key = emailChangeKey(user.id);
  assertMayMessage(key);
  await confirmAsker(user, asker, "email", proof);
  // An unconfirmed registration is not an account and does not reserve its email.
  const other = await auth.findByEmail(email);
  if (other && other.id !== user.id) {
    if (other.email_confirmed_at) throw fieldError(409, "email", EMAIL_TAKEN);
    await auth.deleteUser(other.id);
  }
  const link = await auth.generateLink({ type: "email_change_new", email: user.email, new_email: email });
  limits.messageSent(key);
  await sendMail(email, emailCode(link.email_otp));
  return { resendAt: resendAt() };
}

/**
 * Checks a code of a change this user asked for. Auth answers with a new session, which is ended:
 * the request keeps its own.
 */
async function useChangeCode(
  asker: Asker,
  key: string,
  pending: boolean,
  verify: () => Promise<AuthSession>,
): Promise<AuthUser> {
  const seconds = limits.codeWait(key);
  if (seconds) throw wait(seconds);
  const failed = () => {
    limits.wrongCode(key);
    return wrongCode();
  };
  if (!pending) throw failed();
  let session: AuthSession;
  try {
    session = await verify();
  } catch (error) {
    if (error instanceof AuthError) throw failed();
    throw error;
  }
  await auth.logout(session.access_token, "local");
  if (session.user.id !== asker.userId) throw failed();
  return session.user;
}

export async function verifyEmailChange(asker: Asker, { email, code }: { email: string; code: string }) {
  const user = await activeUser(asker.userId);
  // It may have got an account while the code was on its way.
  await assertEmailFree(email);
  const changed = await useChangeCode(
    asker,
    `email-code:${user.id}`,
    asker.authUser.new_email?.toLowerCase() === email,
    () => auth.verifyEmailCode(email, code),
  );
  // If this is interrupted or fails, the next request copies it (R3).
  await syncContact(user, changed);
  const what = "Your email address was changed";
  await sendAlert(
    user.email,
    alert(what, new Date(), "If it was not you, contact the person who runs this server: this address no longer signs in."),
  );
  await sendAlert(email, alert(what));
}

/** Auth sends the code by text (FR-052). */
export async function startPhoneChange(asker: Asker, phone: string, proof: Proof) {
  if (!authConfig().sms) throw coded(409, "not_configured", "Text messages are not available on this server.");
  const user = await activeUser(asker.userId);
  if (phone === user.phone) throw fieldError(400, "phone", "This is already your phone number.");
  await assertPhoneFree(phone, user.id);
  const key = phoneChangeKey(user.id);
  assertMayMessage(key);
  await confirmAsker(user, asker, "phone", proof);
  try {
    await auth.updateMe(asker.accessToken, { phone });
  } catch (error) {
    if (!(error instanceof AuthError)) throw error;
    if (error.code === "phone_exists") throw fieldError(409, "phone", PHONE_TAKEN);
    if (error.code === "over_sms_send_rate_limit") throw wait(60);
    throw error;
  }
  limits.messageSent(key);
  return { resendAt: resendAt() };
}

export async function verifyPhoneChange(asker: Asker, { phone, code }: { phone: string; code: string }) {
  const user = await activeUser(asker.userId);
  await assertPhoneFree(phone, user.id);
  const changed = await useChangeCode(
    asker,
    `phone-code:${user.id}`,
    asker.authUser.new_phone === digits(phone),
    () => auth.verifyPhone("phone_change", phone, code, asker.accessToken),
  );
  await syncContact(user, changed);
  // Text messages as second step go to the account's number (R11).
  for (const factor of verifiedFactors(asker.authUser).filter((f) => f.factor_type === "phone")) {
    await auth.updateFactor(user.id, factor.id, { phone });
  }
  await sendAlert(user.email, alert("Your phone number was changed"));
}

// ---- The second step (R11) ----

const SECOND_STEP = () => coded(401, "second_step_required", "Finish signing in with your second step.");

/** A session that passed the first step: a normal one, or the one of a recovery link or code. */
export interface Stepper {
  user: User;
  authUser: AuthUser;
  tokens: Tokens;
  /** Present during a recovery: passing the second step does not sign in yet. */
  recovery?: RecoverySession;
}

/** Null when the cookie's link or code no longer works. */
export async function recoveryStepper(cookie: RecoverySession | null): Promise<Stepper | null> {
  if (!cookie) return null;
  try {
    const { user, authUser, session } = await recovering(cookie);
    return { user, authUser, tokens: { access: session.access, refresh: session.refresh }, recovery: session };
  } catch (error) {
    if (error instanceof HttpError && error.code === "link_expired") return null;
    throw error;
  }
}

export async function describeSecondStep({ user, authUser: before, tokens }: Stepper): Promise<SecondStep> {
  const authUser = await applyDueRemoval(before);
  if (!owesSecondStep(authUser, tokens.access)) return { methods: [], recoveryCodes: false, phone: null };
  return secondStep({ access_token: tokens.access, refresh_token: tokens.refresh, user: authUser }, user);
}

/** A text message or a passkey starts with a challenge; an app's code needs one too. */
async function challenge(accessToken: string, factor: AuthFactor, messageKey: string): Promise<SecondStepChallenge> {
  const byText = factor.factor_type === "phone";
  if (byText) assertMayMessage(messageKey);
  let data: Awaited<ReturnType<typeof auth.challengeFactor>>;
  try {
    data = await auth.challengeFactor(accessToken, factor.id, byText ? { channel: "sms" } : {});
  } catch (error) {
    if (!(error instanceof AuthError)) throw error;
    if (error.code === "over_sms_send_rate_limit") throw wait(60);
    if (byText && !authConfig().sms) {
      throw coded(409, "not_configured", "Text messages are not available on this server.");
    }
    throw error;
  }
  if (byText) limits.messageSent(messageKey);
  const webauthn = data.webauthn as { credential_options: { publicKey: Record<string, unknown> } } | undefined;
  return {
    challengeId: data.id,
    ...(byText ? { resendAt: resendAt() } : {}),
    ...(webauthn ? { webauthn: webauthn.credential_options.publicKey } : {}),
  };
}

export async function challengeSecondStep({ user, authUser, tokens }: Stepper, methodId: string) {
  const factor = verifiedFactors(authUser).find((f) => f.id === methodId);
  if (!factor) throw notFound("That method is not available.");
  return challenge(tokens.access, factor, `second-step:${user.id}`);
}

/** Checks a code or a passkey's answer, counting the wrong ones. Auth answers with a new session. */
async function checkProof(key: string, field: string, verify: () => Promise<AuthSession> | null): Promise<AuthSession> {
  const seconds = limits.codeWait(key);
  if (seconds) throw wait(seconds);
  try {
    const session = await verify();
    if (session) return session;
  } catch (error) {
    if (!(error instanceof AuthError)) throw error;
  }
  limits.wrongCode(key);
  const message = field === "recoveryCode" ? "That recovery code is not right, or it was already used." : WRONG_CODE;
  throw new HttpError(400, message, { [field]: [message] }, "link_expired");
}

function verifyWith(
  accessToken: string,
  factor: AuthFactor,
  { challengeId, code, credential }: TwoFactorProof,
  ceremony: "create" | "request",
) {
  const passkey = factor.factor_type === "webauthn";
  if (passkey ? !credential : !code) return null;
  return auth.verifyFactor(accessToken, factor.id, {
    challenge_id: challengeId,
    ...(passkey ? { webauthn: { type: ceremony, credential_response: credential } } : { code }),
  });
}

export async function verifySecondStep({ user, authUser, tokens }: Stepper, proof: SecondStepProof) {
  const key = `second-step:${user.id}`;
  let session: AuthSession;
  if ("recoveryCode" in proof) {
    session = await checkProof(key, "recoveryCode", () => auth.verifyRecoveryCode(tokens.access, proof.recoveryCode));
  } else {
    const factor = verifiedFactors(authUser).find((f) => f.id === proof.methodId);
    session = await checkProof(key, "code", () => (factor ? verifyWith(tokens.access, factor, proof, "request") : null));
  }
  return { tokens: { access: session.access_token, refresh: session.refresh_token }, user: sessionUser(user) };
}

// ---- Two-factor methods (US7) ----

const NAMES: Record<TwoFactorType, string> = {
  totp: "Authenticator app",
  sms: "Text message",
  webauthn: "Security key or passkey",
};

const allFactors = (authUser: AuthUser) => (authUser.factors ?? []).filter((f) => f.factor_type !== "recovery_code");

async function deleteFactor(userId: string, factorId: string) {
  try {
    await auth.deleteFactor(userId, factorId);
  } catch (error) {
    if (!(error instanceof AuthError && error.status === 404)) throw error;
  }
}

/** Auth refuses a change from a session that lost its second step. */
const asSecondStep = (error: unknown) =>
  error instanceof AuthError && error.code === "insufficient_aal" ? SECOND_STEP() : error;

export async function startTwoFactor(asker: Asker, type: TwoFactorType, proof: Proof): Promise<TwoFactorSetup> {
  const user = await activeUser(asker.userId);
  const key = `two-factor-text:${user.id}`;
  if (type === "sms") {
    if (!authConfig().sms) throw coded(409, "not_configured", "Text messages are not available on this server.");
    if (!user.phone) throw coded(409, "phone_required", "Add a phone number first.");
    if (verifiedFactors(asker.authUser).some((f) => f.factor_type === "phone")) {
      throw conflict("Text message is already set up.");
    }
    assertMayMessage(key);
  }
  await confirmAsker(user, asker, "two-factor", proof);
  // One that was never proven is not a method, and would keep its name taken.
  for (const factor of allFactors(asker.authUser).filter((f) => f.status !== "verified")) {
    await deleteFactor(user.id, factor.id);
  }
  const taken = new Set(verifiedFactors(asker.authUser).map((f) => f.friendly_name));
  let name = NAMES[type];
  for (let n = 2; taken.has(name); n++) name = `${NAMES[type]} ${n}`;
  let enrolled: Awaited<ReturnType<typeof auth.enrollFactor>>;
  try {
    enrolled = await auth.enrollFactor(asker.accessToken, {
      factor_type: type === "sms" ? "phone" : type,
      friendly_name: name,
      ...(type === "sms" ? { phone: user.phone } : {}),
      ...(type === "totp" ? { issuer: "pwr-bldr" } : {}),
    });
  } catch (error) {
    if (error instanceof AuthError && error.code === "too_many_enrolled_mfa_factors") {
      throw conflict("You have as many methods as an account can hold. Remove one first.");
    }
    throw asSecondStep(error);
  }
  const factor = { id: enrolled.id, factor_type: type === "sms" ? "phone" : type } as AuthFactor;
  const { challengeId, webauthn } = await challenge(asker.accessToken, factor, key);
  const totp = enrolled.totp as { qr_code: string; secret: string } | undefined;
  return {
    methodId: enrolled.id,
    challengeId,
    ...(totp
      ? { totp: { qr: `data:image/svg+xml;base64,${Buffer.from(totp.qr_code).toString("base64")}`, secret: totp.secret } }
      : {}),
    ...(webauthn ? { webauthn } : {}),
  };
}

/** Proves a new method. The first one also gets the recovery codes, shown only now (FR-058). */
export async function verifyTwoFactor(asker: Asker, methodId: string, proof: TwoFactorProof) {
  const user = await activeUser(asker.userId);
  const factor = allFactors(asker.authUser).find((f) => f.id === methodId && f.status !== "verified");
  const session = await checkProof(`two-factor-code:${user.id}`, "code", () =>
    factor ? verifyWith(asker.accessToken, factor, proof, "create") : null,
  );
  const first = !hasSecondStep(asker.authUser);
  const recoveryCodes = first ? (await auth.generateRecoveryCodes(session.access_token)).codes : undefined;
  await sendAlert(user.email, alert("A two-factor method was added"));
  return { tokens: { access: session.access_token, refresh: session.refresh_token }, recoveryCodes };
}

/**
 * Auth lowers a session that was verified with what was just removed or replaced. New tokens show it
 * at once, so the second step is asked now and not at the next hourly refresh.
 */
async function renewed(asker: Asker & { refreshToken: string }): Promise<Tokens> {
  const session = await auth.refreshGrant(asker.refreshToken);
  return { access: session.access_token, refresh: session.refresh_token };
}

export async function removeTwoFactor(asker: Asker & { refreshToken: string }, methodId: string, proof: Proof) {
  const user = await activeUser(asker.userId);
  const factors = verifiedFactors(asker.authUser);
  if (!factors.some((f) => f.id === methodId)) throw notFound("That method is not available.");
  await confirmAsker(user, asker, "two-factor", proof);
  await deleteFactor(user.id, methodId);
  // With no method left there is nothing to wait for. Auth drops the codes itself.
  if (factors.length === 1) await cancelRemovals(user.id);
  await sendAlert(user.email, alert("A two-factor method was removed"));
  return renewed(asker);
}

export async function newRecoveryCodes(asker: Asker & { refreshToken: string }, proof: Proof) {
  const user = await activeUser(asker.userId);
  if (!hasSecondStep(asker.authUser)) throw conflict("Set up a two-factor method first.");
  await confirmAsker(user, asker, "recovery-codes", proof);
  let codes: string[];
  try {
    const existing = await auth.recoveryCodesStatus(asker.accessToken);
    codes = (await (existing ? auth.regenerateRecoveryCodes : auth.generateRecoveryCodes)(asker.accessToken)).codes;
  } catch (error) {
    throw asSecondStep(error);
  }
  return { tokens: await renewed(asker), recoveryCodes: codes };
}

// ---- Removing two-factor after 7 days (R12) ----

const REMOVAL_DAYS = 7;
const tokenHash = (token: string) => createHash("sha256").update(token).digest("hex");
const newToken = () => randomBytes(32).toString("base64url");

const pendingRemoval = (userId: string) => ({ userId, confirmedAt: { not: null }, cancelledAt: null, completedAt: null });

/**
 * Removes two-factor when its wait is over. There is no timer: this runs each time the second step
 * would matter. Answers with the Auth user as it is afterwards.
 */
export async function applyDueRemoval(authUser: AuthUser): Promise<AuthUser> {
  if (!hasSecondStep(authUser)) return authUser;
  const due = await prisma.twoFactorRemoval.findFirst({
    where: { ...pendingRemoval(authUser.id), removeAt: { lte: new Date() } },
    include: { user: { select: { email: true, deletedAt: true } } },
  });
  if (!due || due.user.deletedAt) return authUser;
  // Two logins at once: only one removes and writes.
  const { count } = await prisma.twoFactorRemoval.updateMany({
    where: { id: due.id, completedAt: null, cancelledAt: null },
    data: { completedAt: new Date() },
  });
  if (count) {
    try {
      for (const factor of allFactors({ ...authUser, factors: await auth.listFactors(authUser.id) })) {
        await deleteFactor(authUser.id, factor.id);
      }
    } catch (error) {
      await prisma.twoFactorRemoval.update({ where: { id: due.id }, data: { completedAt: null } });
      throw error;
    }
    await sendAlert(due.user.email, alert("Two-factor authentication was removed from your account"));
  }
  return (await auth.getUser(authUser.id)) ?? authUser;
}

/** Sends the link that starts the wait, to someone who passed the first step (FR-079). */
export async function requestRemoval({ user, authUser, tokens }: Stepper) {
  if (!owesSecondStep(authUser, tokens.access)) return;
  const key = `two-factor-removal:${user.id}`;
  assertMayMessage(key);
  const token = newToken();
  await prisma.twoFactorRemoval.create({
    data: { userId: user.id, confirmTokenHash: tokenHash(token), confirmExpiresAt: new Date(Date.now() + HOUR) },
  });
  limits.messageSent(key);
  await sendMail(user.email, removalConfirmEmail(token));
}

export async function confirmRemoval(token: string): Promise<{ removeAt: string }> {
  const row = await prisma.twoFactorRemoval.findUnique({
    where: { confirmTokenHash: tokenHash(token) },
    include: { user: { select: { email: true, deletedAt: true } } },
  });
  if (!row || row.confirmedAt || row.cancelledAt || row.confirmExpiresAt <= new Date() || row.user.deletedAt) {
    throw LINK_EXPIRED();
  }
  // A wait that already runs keeps its date and its cancel link.
  const running = await prisma.twoFactorRemoval.findFirst({ where: pendingRemoval(row.userId) });
  if (running) {
    await prisma.twoFactorRemoval.update({ where: { id: row.id }, data: { confirmedAt: new Date(), cancelledAt: new Date() } });
    return { removeAt: running.removeAt!.toISOString() };
  }
  const cancelToken = newToken();
  const removeAt = new Date(Date.now() + REMOVAL_DAYS * 24 * HOUR);
  const { count } = await prisma.twoFactorRemoval.updateMany({
    where: { id: row.id, confirmedAt: null },
    data: { confirmedAt: new Date(), removeAt, cancelTokenHash: tokenHash(cancelToken) },
  });
  if (!count) throw LINK_EXPIRED();
  try {
    await sendMail(row.user.email, removalStartedEmail(removeAt, cancelToken));
  } catch (error) {
    // No wait may run that its owner was not told about (FR-081). The link can be used again.
    await prisma.twoFactorRemoval.updateMany({
      where: { id: row.id, cancelledAt: null, completedAt: null },
      data: { confirmedAt: null, removeAt: null, cancelTokenHash: null },
    });
    throw error;
  }
  return { removeAt: removeAt.toISOString() };
}

/** From the email. Too late once the wait is over. */
export async function cancelRemovalByToken(token: string) {
  const { count } = await prisma.twoFactorRemoval.updateMany({
    where: { cancelTokenHash: tokenHash(token), cancelledAt: null, completedAt: null, removeAt: { gt: new Date() } },
    data: { cancelledAt: new Date() },
  });
  if (!count) throw LINK_EXPIRED();
}

export async function cancelRemovals(userId: string, db: Pick<Tx, "twoFactorRemoval"> = prisma) {
  await db.twoFactorRemoval.updateMany({
    where: { userId, cancelledAt: null, completedAt: null },
    data: { cancelledAt: new Date() },
  });
}

// ---- Deleting the account (US8, R15) ----

const BLOCKED = "876000h";

/**
 * Closes the account and settles its coaching, together or not at all (FR-072). Nothing is erased
 * (R-10). From then on `requireAuth` refuses every session, whether or not Auth can be told.
 */
export async function deleteAccount(asker: Asker, proof: Proof) {
  const user = await activeUser(asker.userId);
  await confirmAsker(user, asker, "delete-account", proof);
  await prisma.$transaction(
    async (tx) => {
      const { count } = await tx.user.updateMany({
        where: { id: user.id, deletedAt: null },
        data: { deletedAt: new Date() },
      });
      if (!count) throw unauthorized();
      await endCoachingForDeletedAccount(tx, user.id);
      await cancelRemovals(user.id, tx);
    },
    // One copy to read and record for each trainee.
    { timeout: 60_000 },
  );
  try {
    await auth.updateUser(user.id, { ban_duration: BLOCKED });
  } catch (error) {
    // The next start of the API blocks it (R13).
    console.error(`Could not block the deleted user ${user.id} in Auth: ${(error as Error).message}`);
  }
  const advice = "If it was not you, contact the person who runs this server.";
  await sendAlert(user.email, alert("Your account was deleted", new Date(), advice));
}

// ---- Google (R7) ----

/** What the `pb_google` cookie holds. */
export interface GoogleTrip extends GoogleSecrets {
  purpose: GoogleQuery["purpose"] | "link";
  returnTo: string;
  popup: boolean;
  action?: ConfirmAction;
  /** Who asked, for linking and confirming. */
  userId?: string;
}

type TripRequest = Pick<GoogleTrip, "purpose" | "returnTo" | "action"> & { popup?: unknown };

export function startGoogle({ purpose, returnTo, popup, action }: TripRequest, userId?: string) {
  const trip: GoogleTrip = { ...newSecrets(), purpose, returnTo, popup: !!popup, action, userId };
  return { trip, url: googleUrl(trip) };
}

/** Linking adds a way into the account: only its owner may start it (FR-087). */
export async function startLink(asker: Asker, proof: Proof) {
  const user = await activeUser(asker.userId);
  await confirmAsker(user, asker, "link-google", proof);
  return startGoogle({ purpose: "link", returnTo: "/account/security" }, user.id);
}

export type GoogleProblem = "use_password" | "cancelled" | "already_linked" | "email_unavailable" | "failed";

export class GoogleRefused extends Error {
  constructor(readonly problem: GoogleProblem) {
    super(problem);
  }
}

async function identify(code: string, trip: GoogleTrip): Promise<GoogleIdentity> {
  try {
    return await googleIdentity(code, trip);
  } catch (error) {
    console.error(`Google sign-in was refused: ${(error as Error).message}`);
    throw new GoogleRefused("failed");
  }
}

const grant = (identity: GoogleIdentity, trip: GoogleTrip, linkTo?: string) =>
  auth.idTokenGrant(
    { provider: "google", id_token: identity.idToken, nonce: trip.nonce, ...(linkTo ? { link_identity: true } : {}) },
    linkTo,
  );

/** Auth answered with another user than expected: takes back what the grant did (R7). */
async function undoGrant(session: AuthSession, sub: string) {
  const row = await prisma.user.findUnique({ where: { id: session.user.id }, select: { googleSub: true } });
  // Nobody's account: the grant created it.
  if (!row) return auth.deleteUser(session.user.id);
  const identity = googleIdentityOf(session.user);
  if (identity && row.googleSub !== sub) {
    await auth
      .unlinkIdentity(session.access_token, identity.identity_id)
      .catch((error: Error) => console.error(`Could not undo a Google link of ${session.user.id}: ${error.message}`));
  }
  await auth.logout(session.access_token, "local");
}

/** By Google id first, then by email: an account is never joined by its email alone (FR-049). */
async function signInWithGoogle(identity: GoogleIdentity, trip: GoogleTrip) {
  const { sub, email } = identity;
  const known = await prisma.user.findUnique({ where: { googleSub: sub } });
  let session: AuthSession;
  let user: User | null;
  if (known) {
    if (known.deletedAt) throw new GoogleRefused("failed");
    session = await grant(identity, trip);
    user = session.user.id === known.id ? known : null;
  } else {
    if (await hasAccount(email!)) throw new GoogleRefused("use_password");
    const inAuth = await auth.findByEmail(email!);
    if (inAuth && !inAuth.email_confirmed_at) await auth.deleteUser(inAuth.id);
    // Confirmed but without our row: theirs only if an earlier Google sign-in of this id made it.
    else if (inAuth && !inAuth.identities?.some((i) => i.provider === "google" && i.identity_data.sub === sub)) {
      throw new GoogleRefused("use_password");
    }
    session = await grant(identity, trip);
    user = await ensureUser(session.user, { googleSub: sub, primaryMethod: "GOOGLE", hasPassword: false });
    if (user && (user.googleSub !== sub || user.deletedAt)) user = null;
  }
  if (!user) {
    await undoGrant(session, sub);
    throw new GoogleRefused("failed");
  }
  return {
    tokens: { access: session.access_token, refresh: session.refresh_token },
    secondStep: hasSecondStep(await applyDueRemoval(session.user)),
  };
}

async function linkGoogle(identity: GoogleIdentity, trip: GoogleTrip, asker: Asker) {
  const user = await activeUser(asker.userId);
  if (user.googleSub === identity.sub) return;
  if (user.googleSub || (await prisma.user.findUnique({ where: { googleSub: identity.sub } }))) {
    throw new GoogleRefused("already_linked");
  }
  let session: AuthSession;
  try {
    session = await grant(identity, trip, asker.accessToken);
  } catch (error) {
    if (error instanceof AuthError) throw new GoogleRefused("already_linked");
    throw error;
  }
  if (session.user.id !== user.id) {
    await undoGrant(session, identity.sub);
    throw new GoogleRefused("failed");
  }
  // The grant opens a second session, at a lower level than this one: end it and keep this one.
  await auth.logout(session.access_token, "local");
  await prisma.user.update({ where: { id: user.id }, data: { googleSub: identity.sub } });
  await sendAlert(user.email, alert("Google was linked to your account"));
}

/**
 * The end of a trip to Google. `asker` is the session of the request, needed to link and confirm.
 * Answers with the cookies to set; a refusal throws `GoogleRefused`.
 */
export async function finishGoogle(
  trip: GoogleTrip,
  code: string,
  asker: Asker | null,
): Promise<{ tokens?: Tokens; secondStep?: boolean; confirmation?: Confirmation }> {
  const identity = await identify(code, trip);
  if (trip.purpose !== "login" && (!asker || asker.userId !== trip.userId)) throw new GoogleRefused("failed");
  if (trip.purpose === "confirm") {
    const user = await activeUser(asker!.userId);
    if (user.googleSub !== identity.sub) throw new GoogleRefused("failed");
    return { confirmation: newConfirmation(user.id, sessionId(asker!.accessToken), trip.action!) };
  }
  if (!identity.email) throw new GoogleRefused("email_unavailable");
  if (trip.purpose === "login") return signInWithGoogle(identity, trip);
  await linkGoogle(identity, trip, asker!);
  return {};
}

// ---- Moving existing users (R13) ----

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

// ---- Public profile (009 US7) ----

/** What any signed-in user sees at `/@handle`. */
export async function publicProfile(viewerId: string, handle: string): Promise<PublicProfile> {
  const user = await userByHandle(prisma, handle);
  const [publicPrograms, featured, coaching] = await Promise.all([
    prisma.program.count({ where: { ownerId: user.id, visibility: "PUBLIC", deletedAt: null } }),
    user.featurePrograms ? featuredPrograms(user.id) : null,
    profileCoaching(user, viewerId),
  ]);
  return {
    handle: publicHandle(user),
    displayName: user.displayName,
    pictureUrl: pictureUrl(user),
    bio: user.bio,
    joinedAt: user.createdAt.toISOString(),
    publicPrograms,
    featured,
    ...coaching,
  };
}
