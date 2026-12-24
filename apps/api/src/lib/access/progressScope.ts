import type { Tx } from "../../db";

/** The reads the scope rules need. Both the database client and a transaction satisfy it. */
export type ScopeReader = Pick<Tx, "program" | "programShare">;

/** An active trainee share: the coached copy's recipient trains on it (R-06). */
const activeTrainee = { revokedAt: null, level: "TRAINEE" as const };

/**
 * A link the coach keeps, read only, because it ended when the trainee's account was deleted
 * (R-13, 009 research R8). The trainee owns the copy by then.
 */
export const formerCoachLink = (coachId: string) => ({
  level: "TRAINEE" as const,
  sharedById: coachId,
  endReason: "TRAINEE_DELETED" as const,
  recipient: { deletedAt: { not: null } },
});

/** The links a coach sees: the active ones and those of deleted trainees. */
export const coachLinks = (coachId: string) => ({
  OR: [{ ...activeTrainee, program: { ownerId: coachId } }, formerCoachLink(coachId)],
});

/**
 * The programs a user's own progress counts (007 FR-002, research R6): programs they own without a
 * trainee share, plus coached copies shared with them at trainee level. Deleted programs are out.
 */
export async function ownScopeProgramIds(db: ScopeReader, userId: string): Promise<string[]> {
  const programs = await db.program.findMany({
    where: {
      deletedAt: null,
      OR: [
        { ownerId: userId, shares: { none: activeTrainee } },
        { shares: { some: { recipientId: userId, ...activeTrainee } } },
      ],
    },
    select: { id: true },
  });
  return programs.map((program) => program.id);
}

/**
 * The programs a coach counts for one trainee (FR-003, research R6): the coach's own programs that
 * are shared with that trainee at trainee level, and the copies kept from a deleted trainee.
 * Deleted programs are out.
 */
export async function coachScopeProgramIds(
  db: ScopeReader,
  coachId: string,
  traineeId: string,
): Promise<string[]> {
  const programs = await db.program.findMany({
    where: {
      deletedAt: null,
      OR: [
        { ownerId: coachId, shares: { some: { recipientId: traineeId, ...activeTrainee } } },
        { shares: { some: { recipientId: traineeId, ...formerCoachLink(coachId) } } },
      ],
    },
    select: { id: true },
  });
  return programs.map((program) => program.id);
}

/** A coach has at least one link on a non-deleted program (research R7). */
export async function isCoach(db: ScopeReader, userId: string): Promise<boolean> {
  const count = await db.programShare.count({
    where: { AND: [coachLinks(userId), { program: { deletedAt: null } }] },
  });
  return count > 0;
}

/**
 * The trainee if they train, or trained until their account was deleted, on one of the coach's
 * programs, else null. A deleted trainee is found so the coach sees the R-13 notice (research R7).
 */
export async function findTrainee(
  db: ScopeReader,
  coachId: string,
  traineeId: string,
): Promise<{ id: string; email: string; handle: string; deletedAt: Date | null } | null> {
  const share = await db.programShare.findFirst({
    where: { recipientId: traineeId, AND: [coachLinks(coachId), { program: { deletedAt: null } }] },
    select: { recipient: { select: { id: true, email: true, handle: true, deletedAt: true } } },
  });
  return share ? share.recipient : null;
}
