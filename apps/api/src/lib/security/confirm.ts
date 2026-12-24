// Confirming identity before a sensitive change (008 research R11). A user with a password sends it
// with the request. One without goes through Google again and holds a signed `pb_confirm` cookie.
import { randomUUID } from "node:crypto";
import type { ConfirmAction } from "@pwr-bldr/shared";
import { coded, HttpError } from "../../middleware/errorHandler";
import { auth, AuthError } from "../supabase/client";
import { COOKIES } from "../supabase/cookies";
import { limits } from "./limits";

/** What the `pb_confirm` cookie holds. */
export interface Confirmation {
  id: string;
  userId: string;
  sessionId: string;
  action: ConfirmAction;
}

export const newConfirmation = (userId: string, sessionId: string, action: ConfirmAction): Confirmation => ({
  id: randomUUID(),
  userId,
  sessionId,
  action,
});

/** Used confirmations, until their cookie would have expired anyway. */
const used = new Map<string, number>();

function useOnce(id: string): boolean {
  const now = Date.now();
  for (const [key, until] of used) if (until <= now) used.delete(key);
  if (used.has(id)) return false;
  used.set(id, now + COOKIES.pb_confirm * 1000);
  return true;
}

interface Request {
  sessionId: string;
  action: ConfirmAction;
  address: string;
  currentPassword?: string;
  confirmation: Confirmation | null;
}

const REQUIRED = () => coded(403, "confirm_identity", "Confirm it is you to continue.");
const WRONG = "That password is not right.";

/** A login in Auth whose extra session ends at once. Slowed like any other login (FR-086). */
async function checkPassword(email: string, password: string, address: string) {
  const right = await limits.password(email, address, async () => {
    try {
      const session = await auth.passwordGrant(email, password);
      await auth.logout(session.access_token, "local");
      return { right: true, value: true };
    } catch (error) {
      if (!(error instanceof AuthError)) throw error;
      return { right: false, value: false };
    }
  });
  if (!right) throw new HttpError(400, WRONG, { currentPassword: [WRONG] });
}

export async function confirmIdentity(
  user: { id: string; email: string; hasPassword: boolean },
  { sessionId, action, address, currentPassword, confirmation }: Request,
): Promise<void> {
  if (user.hasPassword) {
    if (!currentPassword) throw REQUIRED();
    await checkPassword(user.email, currentPassword, address);
    return;
  }
  const valid =
    confirmation?.userId === user.id && confirmation.sessionId === sessionId && confirmation.action === action;
  if (!valid || !useOnce(confirmation.id)) throw REQUIRED();
}
