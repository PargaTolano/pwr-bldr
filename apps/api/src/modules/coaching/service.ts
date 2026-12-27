import type { CoachingEndReason } from "../../../../../prisma/generated/index.js";
import { prisma, type Tx } from "../../db";
import { coachLinks, coachScopeProgramIds, findTrainee, isCoach } from "../../lib/access/progressScope";
import { addDays, localDate, periodStart } from "../../lib/calc/progress";
import { getProgramAccess, OWNER_ONLY, requireRole } from "../../lib/access/programAccess";
import { pictureUrl } from "../../lib/uploads/images";
import { conflict, HttpError, notFound } from "../../middleware/errorHandler";
import { appendHistory } from "../history/service";
import {
  getProgress,
  listProgressExercises,
  loadContent,
  toSnapshot,
} from "../programs/service";
import { type ProgressQuery, type TraineesResponse, type TraineeSummary } from "./schema";

export const TRAINEE_NOT_FOUND = "Trainee not found.";

export const coachingEnded = () => conflict("Coaching has already ended.", "COACHING_ENDED");

/**
 * Ends coaching on a coached copy (R-09, 009 research R8). Call inside the caller's transaction: the
 * share is revoked, the trainee becomes the owner, and the transfer is recorded in history, together
 * or not at all. The program row is locked first, so coaching ends only once.
 */
export async function endCoaching(
  tx: Tx,
  share: { id: string; programId: string; recipientId: string },
  reason: CoachingEndReason,
): Promise<string> {
  await tx.$queryRaw`SELECT id FROM "Program" WHERE id = ${share.programId}::uuid FOR UPDATE`;
  const ended = await tx.programShare.updateMany({
    where: { id: share.id, revokedAt: null },
    data: { revokedAt: new Date(), endReason: reason },
  });
  if (ended.count === 0) throw coachingEnded();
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

/** "End coaching", by the coach or the trainee of a coached copy (009 FR-031, FR-032). */
export function endByRequest(userId: string, programId: string): Promise<{ newOwnerEmail: string }> {
  return prisma.$transaction(
    async (tx) => {
      const link = { programId, level: "TRAINEE" as const, program: { deletedAt: null } };
      const active = await tx.programShare.findFirst({
        where: { ...link, revokedAt: null, OR: [{ recipientId: userId }, { program: { ownerId: userId } }] },
      });
      if (active) {
        const reason = active.recipientId === userId ? "TRAINEE_ENDED" : "COACH_ENDED";
        return { newOwnerEmail: await endCoaching(tx, active, reason) };
      }
      const past = await tx.programShare.count({
        where: { ...link, endReason: { not: null }, OR: [{ recipientId: userId }, { sharedById: userId }] },
      });
      if (past > 0) throw coachingEnded();
      // Neither coach nor trainee: 403 to those who can open the program, else 404.
      requireRole(await getProgramAccess(tx, userId, programId), []);
      throw new Error("unreachable");
    },
    { timeout: 20_000 },
  );
}

/**
 * Ends every coaching link of an account being deleted, as coach and as trainee. The account
 * feature calls this inside its deletion transaction (R-09).
 */
export async function endCoachingForDeletedAccount(tx: Tx, userId: string): Promise<void> {
  const links = await tx.programShare.findMany({
    where: { level: "TRAINEE", revokedAt: null, OR: [{ recipientId: userId }, { sharedById: userId }] },
    orderBy: { programId: "asc" },
  });
  for (const link of links) {
    try {
      await endCoaching(tx, link, link.recipientId === userId ? "TRAINEE_DELETED" : "COACH_DELETED");
    } catch (error) {
      // The other person ended it a moment ago: it is settled already.
      if (!(error instanceof HttpError && error.code === "COACHING_ENDED")) throw error;
    }
  }
}

/** The new owner has read "Coaching ended" (009 FR-035). Dismissing again changes nothing. */
export async function dismissNotice(userId: string, programId: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    requireRole(await getProgramAccess(tx, userId, programId), OWNER_ONLY);
    await tx.programShare.updateMany({
      where: {
        programId,
        recipientId: userId,
        level: "TRAINEE",
        revokedAt: { not: null },
        noticeDismissedAt: null,
      },
      data: { noticeDismissedAt: new Date() },
    });
  });
}

const PERFORMED = ["COMPLETED", "ATTEMPTED"] as const;

/**
 * The coach's trainees with last session, activity and 28-day completion (007 FR-031..FR-036,
 * data-model "TraineeSummary"). "today" and the time zone come from the browser (research R5).
 */
export async function listTrainees(coachId: string, today: string, timeZone: string): Promise<TraineesResponse> {
  const shares = await prisma.programShare.findMany({
    where: { AND: [coachLinks(coachId), { program: { deletedAt: null } }] },
    select: {
      recipient: { select: { id: true, email: true, handle: true, picture: true, deletedAt: true } },
      program: { select: { id: true, name: true, createdAt: true } },
    },
    orderBy: { program: { createdAt: "asc" } },
  });
  if (shares.length === 0) {
    return { isCoach: false, counts: { all: 0, thisWeek: 0, inactive: 0 }, trainees: [] };
  }
  const byTrainee = new Map<
    string,
    Pick<TraineeSummary, "email" | "handle" | "pictureUrl" | "deleted" | "programs">
  >();
  for (const share of shares) {
    const entry = byTrainee.get(share.recipient.id) ?? {
      email: share.recipient.email,
      handle: share.recipient.handle,
      pictureUrl: pictureUrl(share.recipient),
      deleted: share.recipient.deletedAt !== null,
      programs: [],
    };
    entry.programs.push({ id: share.program.id, name: share.program.name });
    byTrainee.set(share.recipient.id, entry);
  }

  const weekStart = periodStart(today, "week");
  const recentFrom = addDays(today, -27);
  const activeFrom = addDays(today, -13);
  const since = new Date(Date.parse(`${recentFrom}T00:00:00Z`) - 36 * 3_600_000); // time zone slack

  const trainees: TraineeSummary[] = await Promise.all(
    [...byTrainee].map(async ([userId, entry]) => {
      const programIds = entry.programs.map((program) => program.id);
      const where = {
        status: { in: [...PERFORMED] },
        blockExercise: { block: { day: { week: { programId: { in: programIds } } } } },
      };
      const [last, recent] = await Promise.all([
        prisma.exerciseSet.findFirst({
          where: { ...where, performedAt: { not: null } },
          orderBy: { performedAt: "desc" },
          select: { performedAt: true },
        }),
        prisma.exerciseSet.findMany({
          where: { ...where, performedAt: { gte: since } },
          select: { status: true, performedAt: true },
        }),
      ]);
      const dated = recent.flatMap((set) =>
        set.performedAt ? [{ status: set.status, date: localDate(set.performedAt, timeZone) }] : [],
      );
      const lately = dated.filter((set) => set.date >= recentFrom && set.date <= today);
      const inactive = !lately.some((set) => set.date >= activeFrom);
      const completed = lately.filter((set) => set.status === "COMPLETED").length;
      return {
        userId,
        email: entry.email,
        handle: entry.handle,
        pictureUrl: entry.pictureUrl,
        deleted: entry.deleted,
        programs: entry.programs,
        lastSessionAt: last?.performedAt?.toISOString() ?? null,
        trainedThisWeek: dated.some((set) => set.date >= weekStart && set.date <= today),
        inactive,
        completionRate: inactive || lately.length === 0 ? null : Math.round((completed / lately.length) * 100),
      };
    }),
  );
  trainees.sort((a, b) => {
    if (a.lastSessionAt === b.lastSessionAt) return a.handle.localeCompare(b.handle);
    if (a.lastSessionAt === null) return 1;
    if (b.lastSessionAt === null) return -1;
    return b.lastSessionAt.localeCompare(a.lastSessionAt);
  });
  return {
    isCoach: true,
    counts: {
      all: trainees.length,
      thisWeek: trainees.filter((trainee) => trainee.trainedThisWeek).length,
      inactive: trainees.filter((trainee) => trainee.inactive).length,
    },
    trainees,
  };
}

/** Whether the user coaches anyone (drives the sidenav, FR-031). */
export const coachesAnyone = (userId: string) => isCoach(prisma, userId);

async function traineeScope(coachId: string, traineeId: string) {
  const trainee = await findTrainee(prisma, coachId, traineeId);
  if (!trainee) throw notFound(TRAINEE_NOT_FOUND);
  return {
    programIds: await coachScopeProgramIds(prisma, coachId, traineeId),
    trainee: {
      userId: trainee.id,
      handle: trainee.handle,
      email: trainee.email,
      deleted: trainee.deletedAt !== null,
    },
  };
}

export async function listTraineeProgressExercises(coachId: string, traineeId: string) {
  const { programIds, trainee } = await traineeScope(coachId, traineeId);
  return { trainee, ...(await listProgressExercises(programIds)) };
}

export async function getTraineeProgress(coachId: string, traineeId: string, query: ProgressQuery) {
  const { programIds, trainee } = await traineeScope(coachId, traineeId);
  return { trainee, ...(await getProgress(programIds, query)) };
}
