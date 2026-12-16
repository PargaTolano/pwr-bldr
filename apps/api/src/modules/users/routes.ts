import { type Request, Router } from "express";
import { requireAuth, userId } from "../../middleware/requireAuth";
import { SESSION_COOKIE } from "../../middleware/session";
import { loginInput, registerInput } from "./schema";
import * as service from "./service";

/** A fresh session id on every sign-in prevents session fixation. */
function startSession(req: Request, id: string): Promise<void> {
  return new Promise((resolve, reject) => {
    req.session.regenerate((error) => {
      if (error) return reject(error);
      req.session.userId = id;
      req.session.save((saveError) => (saveError ? reject(saveError) : resolve()));
    });
  });
}

export const authRouter = Router();

authRouter.post("/auth/register", async (req, res) => {
  const user = await service.register(registerInput.parse(req.body));
  await startSession(req, user.id);
  res.status(201).json({ user });
});

authRouter.post("/auth/login", async (req, res) => {
  const user = await service.login(loginInput.parse(req.body));
  await startSession(req, user.id);
  res.json({ user });
});

authRouter.post("/auth/logout", requireAuth, async (req, res) => {
  await new Promise<void>((resolve, reject) =>
    req.session.destroy((error) => (error ? reject(error) : resolve())),
  );
  res.clearCookie(SESSION_COOKIE);
  res.status(204).end();
});

authRouter.get("/auth/me", requireAuth, async (req, res) => {
  res.json({ user: await service.currentUser(userId(req)) });
});
