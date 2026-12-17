import type { Tx } from "../../db";
import { appendHistory } from "../history/service";
import { loadContent, toSnapshot } from "../programs/service";

/**
 * Ends coaching on a coached copy (R-09, FR-013a). Call inside the caller's transaction: the share
 * is revoked, the trainee becomes the owner, and the transfer is recorded in history, together or
 * not at all.
 */
export async function endCoaching(
  tx: Tx,
  share: { id: string; programId: string; recipientId: string },
): Promise<string> {
  await tx.$queryRaw`SELECT id FROM "Program" WHERE id = ${share.programId}::uuid FOR UPDATE`;
  await tx.programShare.update({ where: { id: share.id }, data: { revokedAt: new Date() } });
  await tx.program.update({
    where: { id: share.programId },
    data: {
      ownerId: share.recipientId,
      version: { increment: 1 },
      editVersion: { increment: 1 },
    },
  });
  const content = await loadContent(tx, { id: share.programId });
  await appendHistory(tx, share.programId, share.recipientId, toSnapshot(content));
  const owner = await tx.user.findUniqueOrThrow({
    where: { id: share.recipientId },
    select: { email: true },
  });
  return owner.email;
}
