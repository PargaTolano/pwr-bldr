import { type Request, type Response, Router } from "express";
import { clearCookie, clearSessionCookies, COOKIES, readCookie, setCookie, setSessionCookies } from "../../lib/supabase/cookies";
import type { Confirmation } from "../../lib/security/confirm";
import { badRequest, coded, notFound } from "../../middleware/errorHandler";
import { authenticate, authenticateFully, requireAuth, requireSession, userId } from "../../middleware/requireAuth";
import { profileUpload } from "../../middleware/upload";
import {
  changeEmailInput,
  changePasswordInput,
  changePhoneInput,
  confirmInput,
  emailInput,
  googleQuery,
  loginInput,
  newPasswordInput,
  profileInput,
  recoveryCodeInput,
  recoveryInput,
  registerInput,
  secondStepChallengeInput,
  secondStepVerifyInput,
  startTwoFactorInput,
  tokenInput,
  verifyEmailInput,
  verifyPhoneInput,
  verifyTwoFactorInput,
} from "./schema";
import * as service from "./service";

export const authRouter = Router();

authRouter.get("/auth/config", (_req, res) => {
  res.json(service.authConfig());
});

authRouter.post("/auth/register", async (req, res) => {
  res.status(202).json(await service.register(registerInput.parse(req.body)));
});

authRouter.post("/auth/register/resend", async (req, res) => {
  await service.resendConfirmation(emailInput.parse(req.body).email);
  res.status(202).json({});
});

authRouter.post("/auth/confirm", async (req, res) => {
  const { tokens, user } = await service.confirm(tokenInput.parse(req.body).token);
  setSessionCookies(res, tokens);
  res.json({ user });
});

authRouter.post("/auth/login", async (req, res) => {
  const { tokens, body } = await service.login(loginInput.parse(req.body), req.ip ?? "");
  setSessionCookies(res, tokens);
  // An earlier recovery in this browser must not stand in for this login's second step.
  clearCookie(res, "pb_recovery");
  res.json(body);
});

authRouter.post("/auth/logout", requireSession, async (req, res) => {
  await service.logout(req.auth!.accessToken);
  clearSessionCookies(res);
  clearCookie(res, "pb_recovery");
  res.status(204).end();
});

authRouter.get("/auth/me", requireAuth, async (req, res) => {
  res.json({ user: await service.currentUser(userId(req)) });
});

const recoveryCookie = (req: Request) => readCookie<service.RecoverySession>(req, "pb_recovery");

/** Lives as long as its link or code. */
const holdRecovery = (res: Response, session: service.RecoverySession) =>
  setCookie(res, "pb_recovery", session, Math.min(COOKIES.pb_recovery, Math.ceil((session.end - Date.now()) / 1000)));

/** The recovery session becomes the normal one. */
function signInRecovered(res: Response, { tokens, user }: Awaited<ReturnType<typeof service.recoverPassword>>) {
  clearCookie(res, "pb_recovery");
  setSessionCookies(res, tokens);
  res.json({ user });
}

authRouter.post("/auth/recovery", (req, res) => {
  const { to, channel } = recoveryInput.parse(req.body);
  res.status(202).json(service.requestRecovery(to, channel));
});

authRouter.get("/auth/recovery", async (req, res) => {
  res.json(await service.currentRecovery(recoveryCookie(req)));
});

authRouter.post("/auth/recovery/open", async (req, res) => {
  const { session, body } = await service.openRecovery(tokenInput.parse(req.body).token);
  holdRecovery(res, session);
  res.json(body);
});

authRouter.post("/auth/recovery/password", async (req, res) => {
  const { password } = newPasswordInput.parse(req.body);
  signInRecovered(res, await service.recoverPassword(recoveryCookie(req), password));
});

authRouter.post("/auth/recovery/sms", async (req, res) => {
  const input = recoveryCodeInput.parse(req.body);
  signInRecovered(res, await service.recoverByCode(input, (session) => holdRecovery(res, session)));
});

/** A recovery in progress comes first; else the session of this browser. */
async function stepper(req: Request, res: Response): Promise<service.Stepper> {
  const recovering = await service.recoveryStepper(recoveryCookie(req));
  if (recovering) return recovering;
  return authenticate(req, res);
}

authRouter.get("/auth/second-step", async (req, res) => {
  res.json(await service.describeSecondStep(await stepper(req, res)));
});

authRouter.post("/auth/second-step/challenge", async (req, res) => {
  const { methodId } = secondStepChallengeInput.parse(req.body);
  res.json(await service.challengeSecondStep(await stepper(req, res), methodId));
});

authRouter.post("/auth/second-step/verify", async (req, res) => {
  const proof = secondStepVerifyInput.parse(req.body);
  const session = await stepper(req, res);
  const { tokens, user } = await service.verifySecondStep(session, proof);
  if (session.recovery) holdRecovery(res, { ...tokens, end: session.recovery.end });
  else setSessionCookies(res, tokens);
  res.json({ user });
});

authRouter.post("/auth/second-step/removal", async (req, res) => {
  await service.requestRemoval(await stepper(req, res));
  res.status(202).json({});
});

authRouter.post("/auth/two-factor-removal/confirm", async (req, res) => {
  res.json(await service.confirmRemoval(tokenInput.parse(req.body).token));
});

authRouter.post("/auth/two-factor-removal/cancel", async (req, res) => {
  await service.cancelRemovalByToken(tokenInput.parse(req.body).token);
  res.status(204).end();
});

function assertGoogle() {
  if (!service.authConfig().google) {
    throw coded(409, "not_configured", "Google sign-in is not available on this server.");
  }
}

authRouter.get("/auth/google", async (req, res) => {
  const query = googleQuery.parse(req.query);
  assertGoogle();
  const user = query.purpose === "login" ? null : (await authenticateFully(req, res)).user;
  const { trip, url } = service.startGoogle(query, user?.id);
  setCookie(res, "pb_google", trip);
  res.redirect(url);
});

/** Where the browser goes after Google: the page it came from, or the popup's own page. */
function back(trip: service.GoogleTrip | null, problem?: service.GoogleProblem): string {
  const url = new URL(trip?.popup ? "/auth/popup" : (trip?.returnTo ?? "/login"), "http://app.invalid");
  if (problem) url.searchParams.set("error", problem);
  return url.pathname + url.search;
}

/** Keeps the page the person first asked for, which the login page holds in `next` (009 research R13). */
function secondStepPage(trip: service.GoogleTrip): string {
  const next = new URL(trip.returnTo, "http://app.invalid").searchParams.get("next");
  return next ? `/second-step?${new URLSearchParams({ next })}` : "/second-step";
}

// A page, not a request of the app: every end is a redirect, never JSON.
authRouter.get("/auth/google/callback", async (req, res) => {
  const trip = readCookie<service.GoogleTrip>(req, "pb_google");
  clearCookie(res, "pb_google");
  const { code, state, error } = req.query;
  try {
    if (!trip || state !== trip.state) throw new service.GoogleRefused("failed");
    if (error === "access_denied") throw new service.GoogleRefused("cancelled");
    if (typeof code !== "string") throw new service.GoogleRefused("failed");
    if (trip.purpose !== "login") await authenticateFully(req, res);
    const done = await service.finishGoogle(trip, code, trip.purpose === "login" ? null : req.auth!);
    if (done.tokens) {
      setSessionCookies(res, done.tokens);
      clearCookie(res, "pb_recovery");
    }
    if (done.confirmation) setCookie(res, "pb_confirm", done.confirmation);
    res.redirect(done.secondStep && !trip.popup ? secondStepPage(trip) : back(trip));
  } catch (failure) {
    if (!(failure instanceof service.GoogleRefused)) {
      // One line, so that nothing from outside can write log lines of its own.
      console.error(`Google sign-in failed: ${(failure as Error).message.replace(/[\r\n]+/g, " ")}`);
    }
    res.redirect(back(trip, failure instanceof service.GoogleRefused ? failure.problem : "failed"));
  }
});

/** The proof of identity a sensitive change carries. */
const proof = (req: Request, currentPassword?: string): service.Proof => ({
  currentPassword,
  confirmation: readCookie<Confirmation>(req, "pb_confirm"),
  address: req.ip ?? "",
});

authRouter.get("/account/security", requireAuth, async (req, res) => {
  res.json(await service.getSecurity(req.auth!));
});

authRouter.put("/account/password", requireAuth, async (req, res) => {
  const input = changePasswordInput.parse(req.body);
  await service.changePassword(req.auth!, input, proof(req, input.currentPassword));
  clearCookie(res, "pb_confirm");
  res.status(204).end();
});

authRouter.post("/account/email", requireAuth, async (req, res) => {
  const { email, currentPassword } = changeEmailInput.parse(req.body);
  const sent = await service.startEmailChange(req.auth!, email, proof(req, currentPassword));
  clearCookie(res, "pb_confirm");
  res.status(202).json(sent);
});

authRouter.post("/account/email/verify", requireAuth, async (req, res) => {
  await service.verifyEmailChange(req.auth!, verifyEmailInput.parse(req.body));
  res.status(204).end();
});

authRouter.post("/account/phone", requireAuth, async (req, res) => {
  const { phone, currentPassword } = changePhoneInput.parse(req.body);
  const sent = await service.startPhoneChange(req.auth!, phone, proof(req, currentPassword));
  clearCookie(res, "pb_confirm");
  res.status(202).json(sent);
});

authRouter.post("/account/phone/verify", requireAuth, async (req, res) => {
  await service.verifyPhoneChange(req.auth!, verifyPhoneInput.parse(req.body));
  res.status(204).end();
});

authRouter.post("/account/google", requireAuth, async (req, res) => {
  assertGoogle();
  const { currentPassword } = confirmInput.parse(req.body);
  const { trip, url } = await service.startLink(req.auth!, proof(req, currentPassword));
  setCookie(res, "pb_google", trip);
  res.json({ url });
});

authRouter.delete("/account/google", requireAuth, async (req, res) => {
  const { currentPassword } = confirmInput.parse(req.body ?? {});
  await service.unlinkGoogle(req.auth!, proof(req, currentPassword));
  clearCookie(res, "pb_confirm");
  res.status(204).end();
});

authRouter.post("/account/two-factor", requireAuth, async (req, res) => {
  const { type, currentPassword } = startTwoFactorInput.parse(req.body);
  const setup = await service.startTwoFactor(req.auth!, type, proof(req, currentPassword));
  clearCookie(res, "pb_confirm");
  res.json(setup);
});

authRouter.post("/account/two-factor/:id/verify", requireAuth, async (req, res) => {
  const input = verifyTwoFactorInput.parse(req.body);
  const { tokens, recoveryCodes } = await service.verifyTwoFactor(req.auth!, String(req.params.id), input);
  setSessionCookies(res, tokens);
  res.json({ recoveryCodes });
});

authRouter.delete("/account/two-factor/:id", requireAuth, async (req, res) => {
  const { currentPassword } = confirmInput.parse(req.body ?? {});
  const tokens = await service.removeTwoFactor(req.auth!, String(req.params.id), proof(req, currentPassword));
  setSessionCookies(res, tokens);
  clearCookie(res, "pb_confirm");
  res.status(204).end();
});

authRouter.post("/account/recovery-codes", requireAuth, async (req, res) => {
  const { currentPassword } = confirmInput.parse(req.body ?? {});
  const { tokens, recoveryCodes } = await service.newRecoveryCodes(req.auth!, proof(req, currentPassword));
  setSessionCookies(res, tokens);
  clearCookie(res, "pb_confirm");
  res.json({ recoveryCodes });
});

authRouter.delete("/account/two-factor-removal", requireAuth, async (req, res) => {
  await service.cancelRemovals(userId(req));
  res.status(204).end();
});

authRouter.delete("/account", requireAuth, async (req, res) => {
  const { currentPassword } = confirmInput.parse(req.body ?? {});
  await service.deleteAccount(req.auth!, proof(req, currentPassword));
  clearSessionCookies(res);
  clearCookie(res, "pb_confirm");
  clearCookie(res, "pb_recovery");
  res.status(204).end();
});

authRouter.get("/account/profile", requireAuth, async (req, res) => {
  res.json({ profile: await service.getProfile(userId(req)) });
});

/** The `data` part of the multipart form. */
function formData(req: Request): unknown {
  try {
    return JSON.parse(String((req.body as { data?: unknown }).data));
  } catch {
    throw badRequest("The request could not be read.");
  }
}

authRouter.put("/account/profile", requireAuth, profileUpload, async (req, res) => {
  const input = profileInput.parse(formData(req));
  res.json({ profile: await service.updateProfile(userId(req), input, req.file?.buffer) });
});

authRouter.get("/uploads/profiles/:userId/:file", requireAuth, async (req, res, next) => {
  const file = String(req.params.file);
  const root = await service.findProfilePicture(String(req.params.userId), file);
  res.sendFile(file, { root, headers: { "X-Content-Type-Options": "nosniff" } }, (error) => {
    if (error) next(res.headersSent ? error : notFound());
  });
});

authRouter.get("/profiles/:handle", requireAuth, async (req, res) => {
  res.json(await service.publicProfile(userId(req), String(req.params.handle)));
});
