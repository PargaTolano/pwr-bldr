import type { Tx } from "../../db";

/** The reads the scope rules need. Both the database client and a transaction satisfy it. */
export type ScopeReader = Pick<Tx, "program" | "programShare">;

/** An active trainee share: the coached copy's recipient trains on it (R-06). */
const activeTrainee = { revokedAt: null, level: "TRAINEE" as const };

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
 * are shared with that trainee at trainee level. Deleted programs are out.
 */
export async function coachScopeProgramIds(
  db: ScopeReader,
  coachId: string,
  traineeId: string,
): Promise<string[]> {
  const programs = await db.program.findMany({
    where: {
      ownerId: coachId,
      deletedAt: null,
      shares: { some: { recipientId: traineeId, ...activeTrainee } },
    },
    select: { id: true },
  });
  return programs.map((program) => program.id);
}

/** A coach owns at least one non-deleted program shared at trainee level (research R7). */
export async function isCoach(db: ScopeReader, userId: string): Promise<boolean> {
  const count = await db.program.count({
    where: { ownerId: userId, deletedAt: null, shares: { some: activeTrainee } },
  });
  return count > 0;
}

/**
 * The trainee if they train on one of the coach's programs, else null. A logically deleted trainee
 * is still found, so the coach can see the R-13 notice (research R7).
 */
export async function findTrainee(
  db: ScopeReader,
  coachId: string,
  traineeId: string,
): Promise<{ id: string; email: string; handle: string; deletedAt: Date | null } | null> {
  const share = await db.programShare.findFirst({
    where: { recipientId: traineeId, ...activeTrainee, program: { ownerId: coachId, deletedAt: null } },
    select: { recipient: { select: { id: true, email: true, handle: true, deletedAt: true } } },
  });
  return share ? share.recipient : null;
}
