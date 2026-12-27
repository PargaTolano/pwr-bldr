import type { Tx } from "../db";
import { notFound } from "../middleware/errorHandler";

/** How a user is shown to others (009 research R12). */
export function publicHandle(user: { handle: string }): string {
  return `@${user.handle}`;
}

/** The name others read for a user: display name, or handle without one (009 FR-035a). */
export function publicName(user: { displayName: string | null; handle: string }): string {
  return user.displayName ?? publicHandle(user);
}

/**
 * The user with this handle, in any letter case, for what others see and do on a profile. A deleted
 * account and an unknown handle answer alike (009 FR-054).
 */
export async function userByHandle(db: Pick<Tx, "$queryRaw" | "user">, handle: string) {
  const [found] = await db.$queryRaw<{ id: string }[]>`
    SELECT id FROM "User" WHERE lower(handle) = lower(${handle}) AND "deletedAt" IS NULL`;
  if (!found) throw notFound("Profile not found.");
  return db.user.findUniqueOrThrow({ where: { id: found.id } });
}
