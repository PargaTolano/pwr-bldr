import { prisma, type Tx } from "../../db";
import { coachScopeProgramIds, findTrainee, isCoach } from "../../lib/access/progressScope";
import { addDays, localDate, periodStart } from "../../lib/calc/progress";
import { pictureUrl } from "../../lib/uploads/images";
import { notFound } from "../../middleware/errorHandler";
import { appendHistory } from "../history/service";
import {
  getProgress,
  listProgressExercises,
  loadContent,
  toSnapshot,
} from "../programs/service";
import { type ProgressQuery, type TraineesResponse, type TraineeSummary } from "./schema";

export const TRAINEE_NOT_FOUND = "Trainee not found.";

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

const PERFORMED = ["COMPLETED", "ATTEMPTED"] as const;

/**
 * The coach's trainees with last session, activity and 28-day completion (007 FR-031..FR-036,
 * data-model "TraineeSummary"). "today" and the time zone come from the browser (research R5).
 */
export async function listTrainees(coachId: string, today: string, timeZone: string): Promise<TraineesResponse> {
  const shares = await prisma.programShare.findMany({
    where: { revokedAt: null, level: "TRAINEE", program: { ownerId: coachId, deletedAt: null } },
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
