import { type Request, type Response, Router } from "express";
import { clearCookie, clearSessionCookies, COOKIES, readCookie, setCookie, setSessionCookies } from "../../lib/supabase/cookies";
import { badRequest, notFound } from "../../middleware/errorHandler";
import { requireAuth, requireSession, userId } from "../../middleware/requireAuth";
import { profileUpload } from "../../middleware/upload";
import {
  emailInput,
  loginInput,
  newPasswordInput,
  profileInput,
  recoveryCodeInput,
  recoveryInput,
  registerInput,
  tokenInput,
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
  res.json(body);
});

authRouter.post("/auth/logout", requireSession, async (req, res) => {
  await service.logout(req.auth!.accessToken);
  clearSessionCookies(res);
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
