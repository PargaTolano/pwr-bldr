import { randomBytes } from "node:crypto";
import { verify } from "@node-rs/argon2";
import { maskPhone } from "@pwr-bldr/shared";
import { Prisma, prisma, type User } from "../../db";
import { badRequest, coded, conflict, HttpError, notFound, unauthorized, wait } from "../../middleware/errorHandler";
import { type Confirmation, confirmIdentity, newConfirmation } from "../../lib/security/confirm";
import { sendAlert, sendMail } from "../../lib/mail/mailer";
import { alert, confirmEmail, emailCode, resetEmail } from "../../lib/mail/messages";
import { isBreached } from "../../lib/security/breach";
import { limits } from "../../lib/security/limits";
import { assurance, auth, AuthError, type AuthSession, type AuthUser, sessionId } from "../../lib/supabase/client";
import type { Tokens } from "../../lib/supabase/cookies";
import { type GoogleIdentity, type GoogleSecrets, googleIdentity, googleUrl, newSecrets } from "../../lib/supabase/google";
import {
  checkPicture,
  pictureUrl,
  profilePictureDir,
  removeProfilePicture,
  saveProfilePicture,
} from "../../lib/uploads/images";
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
  type Recovery,
  type RegisterInput,
  type SecondStep,
  type Security,
  type SessionUser,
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
  return { user, authUser, session };
}

async function describeRecovery(session: RecoverySession, user: User, authUser: AuthUser): Promise<Recovery> {
  const needed = hasSecondStep(authUser) && assurance(session.access) !== "aal2";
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
  const { user } = await recovering(session);
  return { session, body: await describeRecovery(session, user, opened.user) };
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
  if (hasSecondStep(authUser) && assurance(session.access) !== "aal2") {
    throw coded(401, "second_step_required", "Finish signing in with your second step.");
  }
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
  return storePassword(session, account, opened.user, password);
}

// ---- Security ----

/** The signed-in request that asks for a change. */
export interface Asker {
  userId: string;
  accessToken: string;
  authUser: AuthUser;
}

const googleIdentityOf = (authUser: AuthUser) => authUser.identities?.find((i) => i.provider === "google");

export async function getSecurity({ userId, accessToken, authUser }: Asker): Promise<Security> {
  const user = await activeUser(userId);
  const factors = verifiedFactors(authUser);
  const methods = (type: "totp" | "phone" | "webauthn") =>
    factors
      .filter((f) => f.factor_type === type)
      .map((f) => ({ id: f.id, name: f.friendly_name ?? "", createdAt: f.created_at }));
  const [codes, removal] = await Promise.all([
    factors.length ? auth.recoveryCodesStatus(accessToken) : null,
    prisma.twoFactorRemoval.findFirst({
      where: { userId, confirmedAt: { not: null }, cancelledAt: null, completedAt: null },
      select: { removeAt: true },
    }),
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
  await sendAlert(user.email, alert("Your phone number was changed"));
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
    secondStep: hasSecondStep(session.user),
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

/** How a user is shown to others (009 research R12). */
export function publicHandle(user: { handle: string }): string {
  return `@${user.handle}`;
}
