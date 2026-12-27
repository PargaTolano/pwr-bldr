import type { CoachingEndReason } from "../../../../../prisma/generated/index.js";
import { Prisma, prisma, type Tx } from "../../db";
import { coachedTime, REVIEW_AFTER_DAYS } from "../../lib/access/coachedTime";
import { coachLinks, coachScopeProgramIds, findTrainee, isCoach } from "../../lib/access/progressScope";
import { addDays, localDate, periodStart } from "../../lib/calc/progress";
import { getProgramAccess, OWNER_ONLY, requireRole } from "../../lib/access/programAccess";
import { publicHandle, userByHandle } from "../../lib/publicHandle";
import { pictureUrl } from "../../lib/uploads/images";
import { conflict, forbidden, HttpError, notFound, unauthorized } from "../../middleware/errorHandler";
import { appendHistory } from "../history/service";
import {
  copyProgram,
  getProgress,
  listProgressExercises,
  loadContent,
  toSnapshot,
} from "../programs/service";
import {
  type CoachingRequest,
  type CoachReview,
  type CoachReviews,
  FIRST_REVIEWS,
  type ProgressQuery,
  type PublicProfile,
  type ReviewInput,
  type TraineesResponse,
  type TraineeSummary,
} from "./schema";

export const TRAINEE_NOT_FOUND = "Trainee not found.";

export const coachingEnded = () => conflict("Coaching has already ended.", "COACHING_ENDED");

/**
 * Starts coaching: the trainee gets a copy that the coach owns (R-02). Every way to start it goes
 * through here, inside the caller's transaction, so a pending request between the two is settled
 * (009 research R15). Other shares of the program with them end; coaching on earlier copies goes on.
 */
export async function startCoaching(tx: Tx, coachId: string, programId: string, traineeId: string) {
  await tx.programShare.updateMany({
    where: { programId, recipientId: traineeId, revokedAt: null, level: { not: "TRAINEE" } },
    data: { revokedAt: new Date() },
  });
  const copyId = await copyProgram(tx, programId, coachId, "coaching");
  await tx.coachingRequest.updateMany({
    where: { coachId, requesterId: traineeId, status: "PENDING" },
    data: { status: "ACCEPTED", resolvedAt: new Date() },
  });
  return tx.programShare.create({
    data: { programId: copyId, recipientId: traineeId, sharedById: coachId, level: "TRAINEE" },
    include: { recipient: { select: { email: true } } },
  });
}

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
  const requests = await pendingRequests(coachId);
  if (shares.length === 0) {
    return { isCoach: false, counts: { all: 0, thisWeek: 0, inactive: 0 }, trainees: [], requests };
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
    requests,
  };
}

/** Different people, not deleted, being coached now on the coach's programs (009 data-model). */
async function countActiveTrainees(coachId: string): Promise<number> {
  const trainees = await prisma.programShare.findMany({
    where: {
      level: "TRAINEE",
      revokedAt: null,
      recipient: { deletedAt: null },
      program: { ownerId: coachId, deletedAt: null },
    },
    distinct: ["recipientId"],
    select: { recipientId: true },
  });
  return trainees.length;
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

// ---- Reviews of a coach (009 US8) ----

/** Reviews by deleted accounts are neither shown nor counted (FR-063). */
const shownReviews = (coachId: string) => ({ coachId, trainee: { deletedAt: null } });

/** Newest first, from `skip` on. */
async function readReviews(coachId: string, page: { skip?: number; take?: number }): Promise<CoachReview[]> {
  const rows = await prisma.coachReview.findMany({
    where: shownReviews(coachId),
    orderBy: [{ updatedAt: "desc" }, { traineeId: "asc" }],
    ...page,
    include: { trainee: { select: { id: true, handle: true, picture: true } }, program: { select: { name: true } } },
  });
  const time = await coachedTime(prisma, coachId, rows.map((row) => row.traineeId));
  return rows.map((row) => ({
    handle: publicHandle(row.trainee),
    pictureUrl: pictureUrl(row.trainee),
    stars: row.stars,
    text: row.text,
    updatedAt: row.updatedAt.toISOString(),
    coachedDays: time.get(row.traineeId)?.days ?? 0,
    program: row.program.name,
  }));
}

/** The reviews that do not come with the profile. None while the coach hides them (FR-062). */
export async function remainingReviews(handle: string): Promise<CoachReview[]> {
  const coach = await userByHandle(prisma, handle);
  return coach.showReviews ? readReviews(coach.id, { skip: FIRST_REVIEWS }) : [];
}

async function reviewSummary(coachId: string): Promise<CoachReviews> {
  const [groups, first] = await Promise.all([
    prisma.coachReview.groupBy({ by: ["stars"], where: shownReviews(coachId), _count: true }),
    readReviews(coachId, { take: FIRST_REVIEWS }),
  ]);
  const breakdown = [5, 4, 3, 2, 1].map(
    (stars) => groups.find((group) => group.stars === stars)?._count ?? 0,
  ) as CoachReviews["breakdown"];
  const count = breakdown.reduce((sum, n) => sum + n, 0);
  const stars = breakdown.reduce((sum, n, i) => sum + n * (5 - i), 0);
  return { average: count ? Math.round((stars / count) * 10) / 10 : null, count, breakdown, first };
}

/**
 * Writes or replaces the caller's one review of this coach (FR-059, FR-060). One statement, so that
 * two at once do not collide.
 */
export async function saveReview(traineeId: string, handle: string, { stars, text }: ReviewInput): Promise<void> {
  const coach = await userByHandle(prisma, handle);
  if (!coach.showReviews) throw forbidden("This coach does not show reviews.");
  const coached = (await coachedTime(prisma, coach.id, [traineeId])).get(traineeId);
  if (!coached || coached.days < REVIEW_AFTER_DAYS) {
    throw forbidden("Only trainees coached for 4 weeks or more can leave a review.");
  }
  const { programId } = coached;
  await prisma.$executeRaw`
    INSERT INTO "CoachReview" ("coachId", "traineeId", stars, text, "programId", "updatedAt")
    VALUES (${coach.id}::uuid, ${traineeId}::uuid, ${stars}, ${text}, ${programId}::uuid, now())
    ON CONFLICT ("coachId", "traineeId") DO UPDATE
    SET stars = EXCLUDED.stars, text = EXCLUDED.text, "programId" = EXCLUDED."programId", "updatedAt" = EXCLUDED."updatedAt"`;
}

export async function deleteReview(traineeId: string, handle: string): Promise<void> {
  const coach = await userByHandle(prisma, handle);
  await prisma.coachReview.deleteMany({ where: { coachId: coach.id, traineeId } });
}

// ---- Coaching requests (009 US9) ----

const REQUEST_NOT_FOUND = "Request not found.";
const requestResolved = () => conflict("This request has already been answered.", "REQUEST_RESOLVED");

/** Whether the coach coaches this person now. */
const coachesNow = async (db: Pick<Tx, "programShare">, coachId: string, traineeId: string) =>
  (await db.programShare.count({
    where: { recipientId: traineeId, level: "TRAINEE", revokedAt: null, program: { ownerId: coachId, deletedAt: null } },
  })) > 0;

async function pendingRequests(coachId: string): Promise<CoachingRequest[]> {
  const rows = await prisma.coachingRequest.findMany({
    where: { coachId, status: "PENDING", requester: { deletedAt: null } },
    orderBy: { createdAt: "desc" },
    select: { id: true, createdAt: true, requester: { select: { handle: true } } },
  });
  return rows.map(({ id, createdAt, requester }) => ({ id, handle: requester.handle, createdAt: createdAt.toISOString() }));
}

export async function requestCoaching(userId: string, handle: string): Promise<{ id: string }> {
  const coach = await userByHandle(prisma, handle);
  if (coach.id === userId) throw forbidden("You cannot request coaching from yourself.");
  if (!coach.acceptTrainees) throw forbidden("This person is not accepting new trainees.");
  if (await coachesNow(prisma, coach.id, userId)) throw forbidden("This person already coaches you.");
  try {
    return await prisma.coachingRequest.create({ data: { coachId: coach.id, requesterId: userId }, select: { id: true } });
  } catch (error) {
    // The index allows one pending request for each pair.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw conflict("You already sent a request.", "REQUEST_PENDING");
    }
    throw error;
  }
}

/** By its sender. Cancelling again changes nothing. */
export async function cancelRequest(userId: string, id: string): Promise<void> {
  const { count } = await prisma.coachingRequest.updateMany({
    where: { id, requesterId: userId, status: "PENDING" },
    data: { status: "CANCELLED", resolvedAt: new Date() },
  });
  if (count) return;
  const request = await prisma.coachingRequest.findFirst({ where: { id, requesterId: userId }, select: { status: true } });
  if (!request) throw notFound(REQUEST_NOT_FOUND);
  if (request.status !== "CANCELLED") throw requestResolved();
}

/** The coach's pending request, locked so that it is answered once. */
async function requestToAnswer(tx: Tx, coachId: string, id: string) {
  await tx.$queryRaw`SELECT id FROM "CoachingRequest" WHERE id = ${id}::uuid FOR UPDATE`;
  const request = await tx.coachingRequest.findFirst({ where: { id, coachId, requester: { deletedAt: null } } });
  if (!request) throw notFound(REQUEST_NOT_FOUND);
  if (request.status !== "PENDING") throw requestResolved();
  return request;
}

/** Shares a copy of the program as a trainee share does, and settles the request, or neither (FR-067). */
export function acceptRequest(coachId: string, id: string, programId: string): Promise<{ coachedCopyId: string }> {
  return prisma.$transaction(
    async (tx) => {
      const { requesterId } = await requestToAnswer(tx, coachId, id);
      // As for a trainee share: waits for an account being deleted, and makes a deletion wait (R-09).
      const people = await tx.$queryRaw<{ id: string; deleted: boolean }[]>`
        SELECT id, "deletedAt" IS NOT NULL AS deleted FROM "User"
        WHERE id IN (${coachId}::uuid, ${requesterId}::uuid) FOR SHARE`;
      if (people.some((person) => person.id === coachId && person.deleted)) throw unauthorized();
      if (people.some((person) => person.deleted)) throw notFound(REQUEST_NOT_FOUND);
      requireRole(await getProgramAccess(tx, coachId, programId), OWNER_ONLY);
      const coaching = await tx.programShare.count({ where: { programId, level: "TRAINEE", revokedAt: null } });
      if (coaching > 0) throw conflict("You already coach someone on this program. Choose another one.", "COACHING_ACTIVE");
      return { coachedCopyId: (await startCoaching(tx, coachId, programId, requesterId)).programId };
    },
    { timeout: 20_000 },
  );
}

export async function declineRequest(coachId: string, id: string): Promise<void> {
  await prisma.$transaction(async (tx) => {
    await requestToAnswer(tx, coachId, id);
    await tx.coachingRequest.update({ where: { id }, data: { status: "DECLINED", resolvedAt: new Date() } });
  });
}

// ---- What a profile says about coaching (009 US7 to US9) ----

/** The coaching parts of a public profile, and what the viewer may do there. */
export async function profileCoaching(
  coach: { id: string; showReviews: boolean; acceptTrainees: boolean },
  viewerId: string,
): Promise<Pick<PublicProfile, "coach" | "reviews" | "viewer">> {
  const own = coach.id === viewerId;
  const [activeTrainees, summary, time, review, coached, request] = await Promise.all([
    countActiveTrainees(coach.id),
    coach.showReviews ? reviewSummary(coach.id) : null,
    coachedTime(prisma, coach.id, [viewerId]),
    prisma.coachReview.findUnique({
      where: { coachId_traineeId: { coachId: coach.id, traineeId: viewerId } },
      select: { stars: true, text: true },
    }),
    coachesNow(prisma, coach.id, viewerId),
    prisma.coachingRequest.findFirst({
      where: { coachId: coach.id, requesterId: viewerId, status: "PENDING" },
      select: { id: true },
    }),
  ]);
  const mine = time.get(viewerId);
  const canReview = coach.showReviews && !!mine && mine.days >= REVIEW_AFTER_DAYS;
  const program = canReview
    ? await prisma.program.findUniqueOrThrow({ where: { id: mine.programId }, select: { name: true } })
    : null;
  return {
    coach: activeTrainees > 0 ? { activeTrainees } : null,
    reviews: summary && (summary.count > 0 || activeTrainees > 0) ? summary : null,
    viewer: {
      own,
      canRequest: !own && coach.acceptTrainees && !coached && !request,
      requestId: request?.id ?? null,
      canReview,
      reviewProgram: program?.name ?? null,
      review: coach.showReviews ? review : null,
    },
  };
}
