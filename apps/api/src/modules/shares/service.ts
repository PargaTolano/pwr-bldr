import { prisma } from "../../db";
import { getProgramAccess, OWNER_ONLY, requireRole } from "../../lib/access/programAccess";
import { badRequest, conflict, notFound, unauthorized } from "../../middleware/errorHandler";
import { coachingEnded, endCoaching } from "../coaching/service";
import { copyProgram } from "../programs/service";
import type { ShareInput, ShareSummary } from "./schema";

const SHARE_NOT_FOUND = "Share not found.";

const summary = (share: {
  id: string;
  programId: string;
  level: ShareSummary["level"];
  createdAt: Date;
  recipient: { email: string };
}): ShareSummary => ({
  id: share.id,
  programId: share.programId,
  recipientEmail: share.recipient.email,
  level: share.level,
  createdAt: share.createdAt.toISOString(),
});

const withRecipient = { recipient: { select: { email: true } } } as const;

export async function listShares(userId: string, programId: string): Promise<ShareSummary[]> {
  requireRole(await getProgramAccess(prisma, userId, programId), OWNER_ONLY);
  const shares = await prisma.programShare.findMany({
    where: { programId, revokedAt: null },
    include: withRecipient,
    orderBy: { createdAt: "asc" },
  });
  return shares.map(summary);
}

/**
 * Shares a program (FR-001, FR-004). Sharing again replaces the active share of this program with
 * that user (R-16). A trainee share creates a coached copy owned by the caller and shares the copy
 * (R-02), so it never replaces the trainee share of an earlier copy.
 */
export function share(
  userId: string,
  programId: string,
  input: ShareInput,
): Promise<{ share: ShareSummary; coachedCopyId: string | null }> {
  return prisma.$transaction(
    async (tx) => {
      // Waits for an account being deleted, and makes a deletion wait: coaching that started in
      // between would never be settled (R-09).
      await tx.$queryRaw`SELECT id FROM "User" WHERE id = ${userId}::uuid OR email = ${input.email} FOR SHARE`;
      if (!(await tx.user.count({ where: { id: userId, deletedAt: null } }))) throw unauthorized();
      requireRole(await getProgramAccess(tx, userId, programId), OWNER_ONLY);
      const recipient = await tx.user.findFirst({
        where: { email: input.email, deletedAt: null },
        select: { id: true },
      });
      if (!recipient) {
        throw badRequest("Please check the highlighted fields.", {
          email: ["No active account uses this email."],
        });
      }
      if (recipient.id === userId) {
        throw badRequest("Please check the highlighted fields.", {
          email: ["You cannot share a program with yourself."],
        });
      }
      // The trainee's access to their coached copy changes only when coaching ends (R-16 exception).
      if (input.level !== "TRAINEE") {
        const coached = await tx.programShare.count({
          where: { programId, recipientId: recipient.id, revokedAt: null, level: "TRAINEE" },
        });
        if (coached > 0) throw conflict("End coaching before changing their access.", "COACHING_ACTIVE");
      }
      await tx.programShare.updateMany({
        where: {
          programId,
          recipientId: recipient.id,
          revokedAt: null,
          // A trainee share goes to a new copy, so coaching on this one goes on (009 FR-037a).
          ...(input.level === "TRAINEE" && { level: { not: "TRAINEE" as const } }),
        },
        data: { revokedAt: new Date() },
      });
      const coachedCopyId =
        input.level === "TRAINEE" ? await copyProgram(tx, programId, userId, "coaching") : null;
      const created = await tx.programShare.create({
        data: {
          programId: coachedCopyId ?? programId,
          recipientId: recipient.id,
          sharedById: userId,
          level: input.level,
        },
        include: withRecipient,
      });
      return { share: summary(created), coachedCopyId };
    },
    { timeout: 20_000 },
  );
}

/**
 * Revokes an active share (FR-013). Revoking a trainee share ends coaching and gives the copy to
 * the trainee (FR-013a, R-09).
 */
export function revoke(
  userId: string,
  programId: string,
  shareId: string,
): Promise<{ newOwnerEmail: string } | null> {
  return prisma.$transaction(
    async (tx) => {
      // A coach whose trainee ended coaching first is told so, not "not found" (009 edge case).
      const ended = await tx.programShare.count({
        where: { id: shareId, programId, sharedById: userId, endReason: { not: null } },
      });
      if (ended > 0) throw coachingEnded();
      requireRole(await getProgramAccess(tx, userId, programId), OWNER_ONLY);
      const found = await tx.programShare.findFirst({
        where: { id: shareId, programId, revokedAt: null },
      });
      if (!found) throw notFound(SHARE_NOT_FOUND);
      if (found.level === "TRAINEE") return { newOwnerEmail: await endCoaching(tx, found, "COACH_ENDED") };
      await tx.programShare.update({ where: { id: shareId }, data: { revokedAt: new Date() } });
      return null;
    },
    { timeout: 20_000 },
  );
}
