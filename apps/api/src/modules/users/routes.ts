import { Router } from "express";
import { clearSessionCookies, setSessionCookies } from "../../lib/supabase/cookies";
import { requireAuth, requireSession, userId } from "../../middleware/requireAuth";
import { emailInput, loginInput, registerInput, tokenInput } from "./schema";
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
