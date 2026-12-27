import type { Request, RequestHandler, Response } from "express";
import { prisma } from "../db";
import { assurance, auth, AuthError, type AuthSession, type AuthUser } from "../lib/supabase/client";
import { readSessionCookies, setSessionCookies, type Tokens } from "../lib/supabase/cookies";
import { ensureUser, hasSecondStep, syncContact } from "../modules/users/service";
import { coded, unauthorized } from "./errorHandler";

declare global {
  namespace Express {
    interface Request {
      auth?: { userId: string; accessToken: string; refreshToken: string; authUser: AuthUser };
    }
  }
}

/** Parallel requests with the same expired token share one refresh (008 research R3). */
const refreshing = new Map<string, Promise<AuthSession>>();

function refresh(token: string): Promise<AuthSession> {
  let pending = refreshing.get(token);
  if (!pending) {
    pending = auth.refreshGrant(token).finally(() => refreshing.delete(token));
    refreshing.set(token, pending);
  }
  return pending;
}

/** Auth checks every request, so an ended session fails at once (FR-028). */
async function currentSession(tokens: Tokens): Promise<{ authUser: AuthUser; tokens: Tokens }> {
  try {
    return { authUser: await auth.currentUser(tokens.access), tokens };
  } catch (error) {
    if (!(error instanceof AuthError)) throw error;
  }
  try {
    const session = await refresh(tokens.refresh);
    const fresh = { access: session.access_token, refresh: session.refresh_token };
    return { authUser: await auth.currentUser(fresh.access), tokens: fresh };
  } catch (error) {
    if (error instanceof AuthError) throw unauthorized();
    throw error;
  }
}

/** The session, complete or not. Behind it `req.auth` is set. */
export async function authenticate(req: Request, res: Response) {
  const cookies = readSessionCookies(req);
  if (!cookies) throw unauthorized();
  const { authUser, tokens } = await currentSession(cookies);
  let user = await prisma.user.findUnique({ where: { id: authUser.id } });
  // Confirmed in Auth but our row was never written: write it now (R6).
  if (!user && authUser.email_confirmed_at) user = await ensureUser(authUser);
  if (!user || user.deletedAt) throw unauthorized();
  // Seven days since the last use.
  setSessionCookies(res, tokens);
  req.auth = { userId: user.id, accessToken: tokens.access, refreshToken: tokens.refresh, authUser };
  return { user, authUser, tokens };
}

/** A session with the password only is enough: for logging out and for the second step. */
export const requireSession: RequestHandler = async (req, res, next) => {
  await authenticate(req, res);
  next();
};

/** A complete session, second step included. For routes that check it themselves. */
export async function authenticateFully(req: Request, res: Response) {
  const { user, authUser, tokens } = await authenticate(req, res);
  if (hasSecondStep(authUser) && assurance(tokens.access) !== "aal2") {
    throw coded(401, "second_step_required", "Finish signing in with your second step.");
  }
  await syncContact(user, authUser);
  return { user, authUser, tokens };
}

export const requireAuth: RequestHandler = async (req, res, next) => {
  await authenticateFully(req, res);
  next();
};

/** The logged-in user's id. Only valid behind `requireAuth` or `requireSession`. */
export function userId(req: Request): string {
  if (!req.auth) throw unauthorized();
  return req.auth.userId;
}
