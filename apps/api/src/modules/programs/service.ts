import { randomUUID } from "node:crypto";
import { copyName, handleFromEmail } from "@pwr-bldr/shared";
import { Prisma, prisma, type Tx } from "../../db";
import { applyCalculations } from "../../lib/calc/applyCalculations";
import { computeRow } from "../../lib/calc/computeRow";
import { type ColumnRef, calculateProgress, loadPerformedSets, metricsFor } from "../../lib/calc/progress";
import { round4 } from "../../lib/calc/round";
import { formerCoachLink, ownScopeProgramIds } from "../../lib/access/progressScope";
import { canonicalJson } from "../../lib/hash/canonicalJson";
import { planHash } from "../../lib/hash/planHash";
import { toPlan } from "../../lib/access/planView";
import { programStats } from "../hub/service";
import {
  exerciseImageDir,
  type Image,
  imageType,
  removeExerciseImages,
  saveExerciseImages,
} from "../../lib/uploads/images";
import {
  CAN_EDIT,
  canCopy,
  CAN_FEEDBACK,
  getProgramAccess,
  type ProgramAccessInfo,
  OWNER_ONLY,
  PROGRAM_NOT_FOUND,
  requireRole,
} from "../../lib/access/programAccess";
import { badRequest, conflict, forbidden, notFound, toFieldErrors } from "../../middleware/errorHandler";
import { IMAGE_MESSAGE } from "../../middleware/upload";
import { appendHistory } from "../history/service";
import {
  type CalcPreviewInput,
  type CalcPreviewResult,
  type Cell,
  type CreateExerciseInput,
  type CreateProgramInput,
  type ExerciseDetail,
  type ExerciseSet,
  type FeedbackInput,
  feedbackFields,
  feedbackKey,
  performedError,
  tagKey,
  type Visibility,
  type ExerciseSummary,
  type ExerciseOption,
  type ProgressQuery,
  type ProgressResponse,
  type Program,
  type ProgramContent,
  type ProgramStats,
  type ProgramListItem,
  type SaveProgramInput,
  weightIssues,
} from "./schema";
import { exerciseSlug } from "./schema";

export const EXERCISE_NOT_FOUND = "Exercise not found.";
const CHECK_FIELDS = "Please check the highlighted fields.";
const FAILURE_REASON_ONLY_ATTEMPTED = "A failure reason is only for attempted sets.";

/** Per-field bookkeeping for R-18 (research R5). Never part of snapshots or responses. */
export type FeedbackMeta = Record<string, { version: number; byTrainee: boolean }>;
type StoredContent = Omit<ProgramContent, "access">;

/** The catalog a user can find in search: seeded exercises plus their own. */
const visibleTo = (userId: string) => ({ OR: [{ createdById: null }, { createdById: userId }] });
/** Programs a user can open: owned, or reached through an active share. */
const openableBy = (userId: string): Prisma.ProgramWhereInput => ({
  deletedAt: null,
  OR: [
    { ownerId: userId },
    { shares: { some: { recipientId: userId, revokedAt: null } } },
    { shares: { some: formerCoachLink(userId) } },
  ],
});
/** For exercise details and images only: a public program's custom exercises may be opened too. */
const readableBy = (userId: string): Prisma.ProgramWhereInput => ({
  deletedAt: null,
  OR: [{ visibility: "PUBLIC" }, openableBy(userId)],
});
const usedIn = (program: Prisma.ProgramWhereInput): Prisma.ExerciseWhereInput[] => [
  { blockExercises: { some: { block: { day: { week: { program } } } } } },
  { oneRepMaxes: { some: { program } } },
];
const setsOf = (programId: string): Prisma.ExerciseSetWhereInput => ({
  blockExercise: { block: { day: { week: { programId } } } },
});

export async function listPrograms(userId: string): Promise<ProgramListItem[]> {
  const activeTrainee = { where: { revokedAt: null, level: "TRAINEE" as const } };
  const [owned, shared, kept] = await Promise.all([
    prisma.program.findMany({
      where: { ownerId: userId, deletedAt: null },
      include: {
        owner: { select: { email: true } },
        shares: { ...activeTrainee, include: { recipient: { select: { email: true } } } },
      },
    }),
    prisma.programShare.findMany({
      where: { recipientId: userId, revokedAt: null, program: { deletedAt: null } },
      include: {
        recipient: { select: { email: true } },
        program: { include: { owner: { select: { email: true } } } },
      },
    }),
    // Copies of trainees whose account is deleted stay with their former coach (R-13).
    prisma.programShare.findMany({
      where: { ...formerCoachLink(userId), program: { deletedAt: null } },
      include: {
        recipient: { select: { email: true } },
        sharedBy: { select: { email: true } },
        program: true,
      },
    }),
  ]);
  const items: ProgramListItem[] = [
    ...owned.map((p): ProgramListItem => {
      const coaching = p.shares[0];
      return {
        id: p.id,
        name: p.name,
        unitSystem: p.unitSystem,
        visibility: p.visibility,
        relation: coaching ? "COACHED" : "OWNED",
        level: null,
        trainee: coaching?.recipient.email ?? null,
        coach: coaching ? p.owner.email : null,
        updatedAt: p.updatedAt.toISOString(),
      };
    }),
    ...shared.map(
      (share): ProgramListItem => ({
        id: share.program.id,
        name: share.program.name,
        unitSystem: share.program.unitSystem,
        visibility: share.program.visibility,
        relation: "SHARED",
        level: share.level,
        trainee: share.level === "TRAINEE" ? share.recipient.email : null,
        coach: share.level === "TRAINEE" ? share.program.owner.email : null,
        updatedAt: share.program.updatedAt.toISOString(),
      }),
    ),
    ...kept.map(
      (link): ProgramListItem => ({
        id: link.program.id,
        name: link.program.name,
        unitSystem: link.program.unitSystem,
        visibility: link.program.visibility,
        relation: "COACHED",
        level: null,
        trainee: link.recipient.email,
        coach: link.sharedBy.email,
        readOnly: true,
        updatedAt: link.program.updatedAt.toISOString(),
      }),
    ),
  ];
  return items.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
}

const byPosition = { orderBy: { position: "asc" } } as const;

export async function loadContent(tx: Tx, where: Prisma.ProgramWhereInput): Promise<StoredContent> {
  const program = await tx.program.findFirst({
    where,
    include: {
      tags: byPosition,
      oneRepMaxes: {
        include: { exercise: { select: { name: true } } },
        orderBy: { exerciseId: "asc" },
      },
      weeks: {
        ...byPosition,
        include: {
          days: {
            ...byPosition,
            include: {
              blocks: {
                ...byPosition,
                include: {
                  columns: byPosition,
                  exercises: {
                    ...byPosition,
                    include: { exercise: { select: { name: true } }, sets: byPosition },
                  },
                },
              },
            },
          },
        },
      },
    },
  });
  if (!program) throw notFound(PROGRAM_NOT_FOUND);

  return {
    id: program.id,
    version: program.version,
    editVersion: program.editVersion,
    createdAt: program.createdAt.toISOString(),
    updatedAt: program.updatedAt.toISOString(),
    name: program.name,
    unitSystem: program.unitSystem,
    dayLabeling: program.dayLabeling,
    visibility: program.visibility,
    description: program.description,
    tags: program.tags.map((tag) => tag.name),
    oneRepMaxes: program.oneRepMaxes.map((orm) => ({
      exerciseId: orm.exerciseId,
      exerciseName: orm.exercise.name,
      value: orm.value?.toNumber() ?? null,
      sourceWeight: orm.sourceWeight?.toNumber() ?? null,
      sourceReps: orm.sourceReps,
    })),
    weeks: program.weeks.map((week) => ({
      id: week.id,
      days: week.days.map((day) => ({
        id: day.id,
        type: day.type,
        weekday: day.weekday,
        blocks: day.blocks.map((block) => ({
          id: block.id,
          title: block.title,
          description: block.description,
          notes: block.notes,
          columns: block.columns.map((column) => ({
            clientId: column.id,
            id: column.id,
            name: column.name,
            type: column.type,
            feedbackable: column.feedbackable,
          })),
          exercises: block.exercises.map((entry) => ({
            id: entry.id,
            exerciseId: entry.exerciseId,
            exerciseName: entry.exercise.name,
            sets: entry.sets.map((set) => ({
              id: set.id,
              values: set.values as Record<string, Cell>,
              status: set.status,
              failureReason: set.failureReason,
              notes: set.notes,
              performed: set.performed as Record<string, number>,
            })),
          })),
        })),
      })),
    })),
  };
}

/**
 * The content fields recorded in history: no display names, ids of the program or timestamps.
 * Visibility, description and tags appear only when not default, so that the upgrade to them records
 * nothing (009 research R7).
 */
export function toSnapshot(content: Program & { visibility?: Visibility }) {
  return {
    ...(content.visibility === "PUBLIC" && { visibility: content.visibility }),
    ...(content.description && { description: content.description }),
    ...(content.tags?.length && { tags: content.tags }),
    name: content.name,
    unitSystem: content.unitSystem,
    dayLabeling: content.dayLabeling,
    oneRepMaxes: content.oneRepMaxes.map(({ exerciseName: _, ...orm }) => orm),
    weeks: content.weeks.map((week) => ({
      id: week.id,
      days: week.days.map((day) => ({
        ...day,
        blocks: day.blocks.map((block) => ({
          ...block,
          columns: block.columns.map((column) => ({
            ...column,
            feedbackable: column.feedbackable ?? false,
          })),
          exercises: block.exercises.map(({ exerciseName: _, ...entry }) => ({
            ...entry,
            sets: entry.sets.map((set) => ({
              ...set,
              status: set.status ?? "PENDING",
              failureReason: set.failureReason ?? "",
              notes: set.notes ?? "",
              performed: set.performed ?? {},
            })),
          })),
        })),
      })),
    })),
  };
}

export async function getProgram(userId: string, id: string): Promise<ProgramContent> {
  const access = await getProgramAccess(prisma, userId, id);
  const content = await loadContent(prisma, { id });
  return {
    // A visitor receives the plan only (009 research R2).
    ...(access.role === "VISITOR" ? toPlan(content) : content),
    stats: await programStats(prisma, userId, access),
    access: toAccess(access),
  };
}

const toAccess = (access: ProgramAccessInfo) => {
  const { role, coach, trainee, traineeDeleted, endedCoach } = access;
  // Who coaches whom is not part of a public program.
  const visitor = role === "VISITOR";
  return {
    role,
    coach: visitor ? null : coach,
    trainee: visitor ? null : trainee,
    ...(traineeDeleted && { traineeDeleted }),
    ...(endedCoach && { coachingEnded: { coach: handleFromEmail(endedCoach) } }),
    canCopy: canCopy(access),
  };
};

const ownerAccess = { role: "OWNER" as const, coach: null, trainee: null, canCopy: true };

export function createProgram(userId: string, input: CreateProgramInput): Promise<ProgramContent> {
  return prisma.$transaction(async (tx) => {
    const { id } = await tx.program.create({ data: { ...input, ownerId: userId } });
    const content = await loadContent(tx, { id });
    await appendHistory(tx, id, userId, toSnapshot(content));
    const stats: ProgramStats = { average: null, ratings: 0, copies: 0, myRating: null };
    return { ...content, stats, access: ownerAccess };
  });
}

/** Logical deletion only (R-10). */
export async function deleteProgram(userId: string, id: string): Promise<void> {
  requireRole(await getProgramAccess(prisma, userId, id), OWNER_ONLY);
  await prisma.program.update({ where: { id }, data: { deletedAt: new Date() } });
}

/** An exercise may be used if it can be found in search or the stored program already uses it. */
async function assertExercisesExist(
  tx: Tx,
  userId: string,
  programId: string,
  program: Program,
): Promise<void> {
  const uses: { id: string; path: string }[] = program.oneRepMaxes.map((orm, i) => ({
    id: orm.exerciseId,
    path: `program.oneRepMaxes.${i}.exerciseId`,
  }));
  program.weeks.forEach((week, w) =>
    week.days.forEach((day, d) =>
      day.blocks.forEach((block, b) =>
        block.exercises.forEach((entry, e) =>
          uses.push({
            id: entry.exerciseId,
            path: `program.weeks.${w}.days.${d}.blocks.${b}.exercises.${e}.exerciseId`,
          }),
        ),
      ),
    ),
  );
  const found = await tx.exercise.findMany({
    where: {
      id: { in: uses.map((use) => use.id) },
      OR: [...visibleTo(userId).OR, ...usedIn({ id: programId })],
    },
    select: { id: true },
  });
  const known = new Set(found.map((exercise) => exercise.id));
  const unknown = uses.filter((use) => !known.has(use.id));
  if (unknown.length > 0) {
    throw badRequest(
      CHECK_FIELDS,
      Object.fromEntries(unknown.map((use) => [use.path, ["Unknown exercise."]])),
    );
  }
}

/** Gives every item without an id one, so several writes of the same tree keep their ids. */
function withIds(program: Program): Program {
  return {
    ...program,
    weeks: program.weeks.map((week) => ({
      ...week,
      id: week.id ?? randomUUID(),
      days: week.days.map((day) => ({
        ...day,
        id: day.id ?? randomUUID(),
        blocks: day.blocks.map((block) => ({
          ...block,
          id: block.id ?? randomUUID(),
          exercises: block.exercises.map((entry) => ({
            ...entry,
            id: entry.id ?? randomUUID(),
            sets: entry.sets.map((set) => ({ ...set, id: set.id ?? randomUUID() })),
          })),
        })),
      })),
    })),
  };
}

async function loadMeta(tx: Tx, programId: string): Promise<Map<string, FeedbackMeta>> {
  const sets = await tx.exerciseSet.findMany({
    where: setsOf(programId),
    select: { id: true, feedbackMeta: true },
  });
  return new Map(sets.map((set) => [set.id, set.feedbackMeta as FeedbackMeta]));
}

const PERFORMED_STATUSES: ReadonlySet<string> = new Set(["COMPLETED", "ATTEMPTED"]);

/**
 * When a set was performed (007 FR-006, research R1). Set when it first becomes Completed or
 * Attempted, kept while it moves between those two, cleared when it returns to Pending. A set that
 * was already performed but has no date (no history, research R3) keeps none.
 */
export function nextPerformedAt(
  before: { status: string; performedAt: Date | null } | null,
  nextStatus: string,
  now: Date,
): Date | null {
  if (!PERFORMED_STATUSES.has(nextStatus)) return null;
  if (before && PERFORMED_STATUSES.has(before.status)) return before.performedAt;
  return now;
}

/** Replaces the whole tree. Positions come from array order. */
async function writeTree(
  tx: Tx,
  programId: string,
  program: Program,
  meta: Map<string, FeedbackMeta> = new Map(),
): Promise<void> {
  // Read before the delete below: the rows are recreated with the same ids (007 R1).
  const stored = new Map(
    (
      await tx.exerciseSet.findMany({
        where: setsOf(programId),
        select: { id: true, status: true, performedAt: true },
      })
    ).map((row) => [row.id, row]),
  );
  const now = new Date();
  await tx.week.deleteMany({ where: { programId } });
  // Missing means unchanged.
  if (program.tags) {
    await tx.programTag.deleteMany({ where: { programId } });
    await tx.programTag.createMany({
      data: program.tags.map((name, position) => ({ programId, key: tagKey(name), name, position })),
    });
  }
  await tx.programOneRepMax.deleteMany({ where: { programId } });

  const weeks: Prisma.WeekCreateManyInput[] = [];
  const days: Prisma.DayCreateManyInput[] = [];
  const blocks: Prisma.BlockCreateManyInput[] = [];
  const columns: Prisma.ColumnCreateManyInput[] = [];
  const exercises: Prisma.BlockExerciseCreateManyInput[] = [];
  const sets: Prisma.ExerciseSetCreateManyInput[] = [];

  program.weeks.forEach((week, weekPosition) => {
    const weekId = week.id ?? randomUUID();
    weeks.push({ id: weekId, programId, position: weekPosition });
    week.days.forEach((day, dayPosition) => {
      const dayId = day.id ?? randomUUID();
      days.push({
        id: dayId,
        weekId,
        position: dayPosition,
        type: day.type,
        weekday: day.weekday ?? null,
      });
      day.blocks.forEach((block, blockPosition) => {
        const blockId = block.id ?? randomUUID();
        blocks.push({
          id: blockId,
          dayId,
          position: blockPosition,
          title: block.title,
          description: block.description || null,
          notes: block.notes,
        });
        const columnIds = new Set(block.columns.map((column) => column.clientId));
        block.columns.forEach((column, position) =>
          columns.push({
            id: column.clientId,
            blockId,
            position,
            name: column.name,
            type: column.type,
            feedbackable: column.feedbackable ?? false,
          }),
        );
        block.exercises.forEach((entry, position) => {
          const blockExerciseId = entry.id ?? randomUUID();
          exercises.push({ id: blockExerciseId, blockId, position, exerciseId: entry.exerciseId });
          entry.sets.forEach((set, setPosition) => {
            const id = set.id ?? randomUUID();
            // Performed values of deleted columns go with them.
            const performed = Object.fromEntries(
              Object.entries(set.performed ?? {}).filter(([columnId]) => columnIds.has(columnId)),
            );
            sets.push({
              id,
              blockExerciseId,
              position: setPosition,
              values: set.values as Prisma.InputJsonValue,
              status: set.status ?? "PENDING",
              failureReason: set.failureReason ?? "",
              notes: set.notes ?? "",
              performed,
              feedbackMeta: (meta.get(id) ?? {}) as Prisma.InputJsonValue,
              performedAt: nextPerformedAt(stored.get(id) ?? null, set.status ?? "PENDING", now),
            });
          });
        });
      });
    });
  });

  await tx.week.createMany({ data: weeks });
  await tx.day.createMany({ data: days });
  await tx.block.createMany({ data: blocks });
  await tx.column.createMany({ data: columns });
  await tx.blockExercise.createMany({ data: exercises });
  await tx.exerciseSet.createMany({ data: sets });
  await tx.programOneRepMax.createMany({
    data: program.oneRepMaxes.map((orm) => ({
      programId,
      exerciseId: orm.exerciseId,
      value: orm.value,
      sourceWeight: orm.sourceWeight ?? null,
      sourceReps: orm.sourceReps ?? null,
    })),
  });
}

/** Locks the program row so versions and history stay linear. */
const lockProgram = (tx: Tx, id: string) =>
  tx.$queryRaw`SELECT id FROM "Program" WHERE id = ${id}::uuid FOR UPDATE`;

async function bumpAndRecord(
  tx: Tx,
  programId: string,
  ownerId: string,
  data: { edit: boolean; touch: boolean },
): Promise<StoredContent> {
  await tx.program.update({
    where: { id: programId },
    data: {
      version: { increment: 1 },
      ...(data.edit ? { editVersion: { increment: 1 } } : {}),
      ...(data.touch ? { updatedAt: new Date() } : {}),
    },
  });
  const content = await loadContent(tx, { id: programId });
  await appendHistory(tx, programId, ownerId, toSnapshot(content));
  return content;
}

const getField = (set: ExerciseSet, field: string): unknown => feedbackFields(set)[field];

function setField(set: ExerciseSet, field: string, value: unknown): ExerciseSet {
  if (field === "status") return { ...set, status: value as ExerciseSet["status"] };
  if (field === "failureReason") return { ...set, failureReason: value as string };
  if (field === "notes") return { ...set, notes: value as string };
  const columnId = field.slice("performed.".length);
  const performed = { ...set.performed };
  if (value === undefined || value === null) delete performed[columnId];
  else performed[columnId] = value as number;
  return { ...set, performed };
}

interface StoredSet {
  set: ExerciseSet;
  meta: FeedbackMeta;
}

async function loadStoredSets(tx: Tx, programId: string): Promise<Map<string, StoredSet>> {
  const rows = await tx.exerciseSet.findMany({ where: setsOf(programId) });
  return new Map(
    rows.map((row) => [
      row.id,
      {
        set: {
          id: row.id,
          values: row.values as Record<string, Cell>,
          status: row.status,
          failureReason: row.failureReason,
          notes: row.notes,
          performed: row.performed as Record<string, number>,
        },
        meta: row.feedbackMeta as FeedbackMeta,
      },
    ]),
  );
}

const mapSets = (program: Program, map: (set: ExerciseSet) => ExerciseSet): Program => ({
  ...program,
  weeks: program.weeks.map((week) => ({
    ...week,
    days: week.days.map((day) => ({
      ...day,
      blocks: day.blocks.map((block) => ({
        ...block,
        exercises: block.exercises.map((entry) => ({ ...entry, sets: entry.sets.map(map) })),
      })),
    })),
  })),
});

/**
 * Merges stored feedback into a draft (FR-029a, research R5). Fields the draft did not change keep
 * their stored value. A changed field that a trainee changed after the draft was loaded is
 * returned in `restore`: the draft's value is saved first, then the trainee's (R-18).
 */
function mergeFeedback(
  draft: Program,
  stored: Map<string, StoredSet>,
  changes: Set<string>,
  draftVersion: number,
  newVersion: number,
) {
  const meta = new Map<string, FeedbackMeta>();
  const restore = new Map<string, Record<string, unknown>>();
  const merged = mapSets(draft, (set) => {
    const before = set.id ? stored.get(set.id) : undefined;
    if (!before || !set.id) return set;
    const id = set.id;
    let next = set;
    const setMeta: FeedbackMeta = { ...before.meta };
    const fields = new Set([
      ...Object.keys(feedbackFields(set)),
      ...Object.keys(feedbackFields(before.set)),
    ]);
    for (const field of fields) {
      const storedValue = getField(before.set, field);
      if (!changes.has(feedbackKey(id, field))) {
        next = setField(next, field, storedValue);
        continue;
      }
      const last = before.meta[field];
      if (last?.byTrainee && last.version > draftVersion && getField(set, field) !== storedValue) {
        (restore.get(id) ?? restore.set(id, {}).get(id)!)[field] = storedValue;
      } else if (getField(set, field) !== storedValue) {
        setMeta[field] = { version: newVersion, byTrainee: false };
      }
    }
    meta.set(id, setMeta);
    return next;
  });
  return { merged, meta, restore };
}

export async function saveContent(
  userId: string,
  id: string,
  input: SaveProgramInput,
): Promise<ProgramContent> {
  try {
    return await prisma.$transaction(
      async (tx) => {
        await lockProgram(tx, id);
        const access = await getProgramAccess(tx, userId, id);
        requireRole(access, CAN_EDIT);
        if (input.visibility !== undefined && access.role !== "OWNER") {
          throw forbidden("Only the owner can change the visibility of a program.");
        }
        const current = await tx.program.findUniqueOrThrow({ where: { id } });
        if (current.editVersion !== input.baseVersion) {
          throw conflict("This program changed since you started editing. Reload to continue.", "PROGRAM_CHANGED");
        }
        if (current.unitSystem !== input.program.unitSystem) {
          throw badRequest("The unit system of a program cannot be changed.");
        }

        // Stored 1RMs have up to four decimals (kg); calculate from the same value that is stored.
        const program = withIds(
          applyCalculations({
            ...input.program,
            oneRepMaxes: input.program.oneRepMaxes.map((orm) => ({
              ...orm,
              value: orm.value === null ? null : round4(orm.value),
            })),
          }),
        );
        const issues = weightIssues(program);
        if (issues.length > 0) {
          throw badRequest(CHECK_FIELDS, toFieldErrors(issues, "program."));
        }
        await assertExercisesExist(tx, userId, id, program);

        const { merged, meta, restore } = mergeFeedback(
          program,
          await loadStoredSets(tx, id),
          new Set(input.feedbackChanges ?? []),
          input.version ?? current.version,
          current.version + 1,
        );
        await writeTree(tx, id, merged, meta);
        await tx.program.update({
          where: { id },
          data: { name: program.name, dayLabeling: program.dayLabeling, description: program.description },
        });
        const visibility = input.visibility ?? current.visibility;
        if (visibility === "PUBLIC" && access.trainee !== null) {
          throw conflict("End coaching before making this program public.", "COACHING_ACTIVE");
        }
        // The hash is set with the visibility, so the database refuses a second identical one.
        await tx.program.update({
          where: { id },
          data: {
            visibility,
            planHash:
              visibility === "PUBLIC" ? planHash(await loadContent(tx, { id }), access.program.ownerId) : null,
          },
        });
        let content = await bumpAndRecord(tx, id, access.program.ownerId, { edit: true, touch: true });
        if (restore.size > 0) {
          const now = new Date();
          for (const [setId, fields] of restore) {
            const row = content.weeks
              .flatMap((w) => w.days.flatMap((d) => d.blocks.flatMap((b) => b.exercises.flatMap((e) => e.sets))))
              .find((set) => set.id === setId)!;
            let set = row;
            for (const [field, value] of Object.entries(fields)) set = setField(set, field, value);
            const prior = await tx.exerciseSet.findUniqueOrThrow({
              where: { id: setId },
              select: { status: true, performedAt: true },
            });
            await tx.exerciseSet.update({
              where: { id: setId },
              data: {
                status: set.status,
                failureReason: set.failureReason,
                notes: set.notes,
                performed: set.performed ?? {},
                performedAt: nextPerformedAt(prior, set.status ?? prior.status, now),
              },
            });
          }
          content = await bumpAndRecord(tx, id, access.program.ownerId, { edit: false, touch: true });
        }
        const after = { ...access, program: { ...access.program, visibility } };
        return { ...content, stats: await programStats(tx, userId, after), access: toAccess(after) };
      },
      { timeout: 20_000 },
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      // The partial index over (ownerId, planHash): the same program is already published.
      if (JSON.stringify(error.meta ?? {}).match(/planHash|Program_published_plan_key/)) {
        throw conflict("You already published this exact program.", "ALREADY_PUBLISHED");
      }
      throw badRequest("The program contains duplicate identifiers. Reload and try again.");
    }
    throw error;
  }
}

/**
 * Records feedback outside editing mode (FR-026). A coach writing over a trainee change they had
 * not seen is recorded first, then the trainee's value is restored and recorded (R-18).
 */
export async function writeFeedback(
  userId: string,
  programId: string,
  setId: string,
  input: FeedbackInput,
): Promise<ProgramContent> {
  return prisma.$transaction(
    async (tx) => {
      await lockProgram(tx, programId);
      const access = await getProgramAccess(tx, userId, programId);
      requireRole(access, CAN_FEEDBACK);
      const row = await tx.exerciseSet.findFirst({
        where: { id: setId, ...setsOf(programId) },
        include: { blockExercise: { include: { block: { include: { columns: true } } } } },
      });
      if (!row) throw notFound("Set not found.");
      const trainee = access.role === "TRAINEE";
      const columns = new Map(row.blockExercise.block.columns.map((column) => [column.id, column]));

      const errors: Record<string, string[]> = {};
      for (const [columnId, value] of Object.entries(input.performed ?? {})) {
        const column = columns.get(columnId);
        if (!column) {
          errors[`performed.${columnId}`] = ["Unknown column."];
          continue;
        }
        if (trainee && !column.feedbackable) {
          throw forbidden("You can only record results in feedbackable columns.");
        }
        const message = value === null ? null : performedError(column.type, value);
        if (message) errors[`performed.${columnId}`] = [message];
      }
      const status = input.status ?? row.status;
      if (input.failureReason !== undefined && status !== "ATTEMPTED") {
        errors.failureReason = [FAILURE_REASON_ONLY_ATTEMPTED];
      }
      if (Object.keys(errors).length > 0) throw badRequest(CHECK_FIELDS, errors);

      const before: ExerciseSet = {
        id: row.id,
        values: row.values as Record<string, Cell>,
        status: row.status,
        failureReason: row.failureReason,
        notes: row.notes,
        performed: row.performed as Record<string, number>,
      };
      const changes: [string, unknown][] = [
        ...(input.status !== undefined ? [["status", input.status] as [string, unknown]] : []),
        ...(input.failureReason !== undefined ? [["failureReason", input.failureReason] as [string, unknown]] : []),
        ...(input.notes !== undefined ? [["notes", input.notes] as [string, unknown]] : []),
        ...Object.entries(input.performed ?? {}).map(
          ([columnId, value]) => [`performed.${columnId}`, value] as [string, unknown],
        ),
      ];
      const meta = { ...(row.feedbackMeta as FeedbackMeta) };
      const newVersion = access.program.version + 1;
      let after = before;
      const restore: [string, unknown][] = [];
      for (const [field, value] of changes) {
        after = setField(after, field, value);
        const last = meta[field];
        if (!trainee && last?.byTrainee && last.version > input.version) {
          restore.push([field, getField(before, field)]);
        } else {
          meta[field] = { version: newVersion, byTrainee: trainee };
        }
      }

      const now = new Date();
      const write = (set: ExerciseSet) =>
        tx.exerciseSet.update({
          where: { id: setId },
          data: {
            status: set.status,
            failureReason: set.failureReason,
            notes: set.notes,
            performed: set.performed ?? {},
            feedbackMeta: meta as Prisma.InputJsonValue,
            performedAt: nextPerformedAt(row, set.status ?? row.status, now),
          },
        });
      const ownerId = access.program.ownerId;
      await write(after);
      let content = await bumpAndRecord(tx, programId, ownerId, { edit: false, touch: true });
      if (restore.length > 0) {
        for (const [field, value] of restore) after = setField(after, field, value);
        await write(after);
        content = await bumpAndRecord(tx, programId, ownerId, { edit: false, touch: true });
      }
      return { ...content, access: toAccess(access) };
    },
    { timeout: 20_000 },
  );
}

/**
 * Who a copy is for (009 research R4). "own": the owner's duplicate, 1RMs kept. "other": another
 * user's copy of a public program, the plan only, which counts towards the source's copies.
 * "coaching": the coached copy a trainee share makes.
 */
export type CopyMode = "own" | "other" | "coaching";

/**
 * Makes an independent copy for a new owner (research R7): new ids everywhere, feedback reset,
 * feedbackable flags, description and tags kept. The copy is private and starts its own history.
 */
export async function copyProgram(
  tx: Tx,
  sourceId: string,
  newOwnerId: string,
  mode: CopyMode,
  nameFor: (sourceName: string) => string = (sourceName) => sourceName,
): Promise<string> {
  const stored = await loadContent(tx, { id: sourceId });
  const source = mode === "other" ? toPlan(stored) : stored;
  const copy: Program = {
    name: nameFor(source.name),
    unitSystem: source.unitSystem,
    dayLabeling: source.dayLabeling,
    oneRepMaxes: source.oneRepMaxes,
    description: source.description,
    tags: source.tags,
    weeks: source.weeks.map((week) => ({
      id: randomUUID(),
      days: week.days.map((day) => ({
        id: randomUUID(),
        type: day.type,
        weekday: day.weekday,
        blocks: day.blocks.map((block) => {
          const ids = new Map(block.columns.map((column) => [column.clientId, randomUUID()]));
          return {
            id: randomUUID(),
            title: block.title,
            description: block.description,
            notes: block.notes,
            columns: block.columns.map((column) => ({
              clientId: ids.get(column.clientId)!,
              name: column.name,
              type: column.type,
              feedbackable: column.feedbackable ?? false,
            })),
            exercises: block.exercises.map((entry) => ({
              id: randomUUID(),
              exerciseId: entry.exerciseId,
              sets: entry.sets.map((set) => ({
                id: randomUUID(),
                values: Object.fromEntries(
                  Object.entries(set.values).map(([columnId, cell]) => [ids.get(columnId) ?? columnId, cell]),
                ),
                status: "PENDING" as const,
                failureReason: "",
                notes: "",
                performed: {},
              })),
            })),
          };
        }),
      })),
    })),
  };
  const { id } = await tx.program.create({
    data: {
      ownerId: newOwnerId,
      name: copy.name,
      unitSystem: copy.unitSystem,
      dayLabeling: copy.dayLabeling,
      description: copy.description,
      copiedFromId: sourceId,
      copiedByOther: mode === "other",
    },
  });
  await writeTree(tx, id, mode === "other" ? applyCalculations(copy) : copy);
  await appendHistory(tx, id, newOwnerId, toSnapshot(await loadContent(tx, { id })));
  return id;
}

/** "Copy to my programs" (FR-006). */
export function copyToMyPrograms(userId: string, programId: string): Promise<{ id: string }> {
  return prisma.$transaction(
    async (tx) => {
      const access = await getProgramAccess(tx, userId, programId);
      if (!canCopy(access)) throw forbidden("Copying is off for this program.");
      const mode = access.role === "OWNER" ? "own" : "other";
      return { id: await copyProgram(tx, programId, userId, mode, copyName) };
    },
    { timeout: 20_000 },
  );
}

export function previewCalculations(input: CalcPreviewInput): CalcPreviewResult[] {
  const maxes = new Map(input.oneRepMaxes.map((orm) => [orm.exerciseId, orm.value]));
  return input.rows.map(({ key, exerciseId, ...row }) => ({
    key,
    ...computeRow({ ...row, oneRepMax: maxes.get(exerciseId) }),
  }));
}

const summary = (exercise: {
  id: string;
  name: string;
  equipment: string | null;
  createdById: string | null;
}): ExerciseSummary => ({
  id: exercise.id,
  name: exercise.name,
  equipment: exercise.equipment,
  custom: exercise.createdById !== null,
});

export async function searchExercises(
  userId: string,
  query: string,
  limit: number,
): Promise<ExerciseSummary[]> {
  // Escape LIKE wildcards so they match literally.
  const term = query.trim().replace(/[\\%_]/g, "\\$&");
  const found = await prisma.exercise.findMany({
    where: {
      ...visibleTo(userId),
      ...(term ? { name: { contains: term, mode: "insensitive" } } : {}),
    },
    orderBy: [{ name: "asc" }, { createdAt: "asc" }],
    take: limit,
  });
  return found.map(summary);
}

const imageUrl = (base: string, path: string) =>
  `${base}/${path.split("/").map(encodeURIComponent).join("/")}`;

/** Seeded, own, or used in a program the user can open (FR-011). Search stays seeded plus own. */
const viewableBy = (userId: string): Prisma.ExerciseWhereInput => ({
  OR: [...visibleTo(userId).OR, ...usedIn(readableBy(userId))],
});

export async function getExercise(userId: string, id: string): Promise<ExerciseDetail> {
  const exercise = await prisma.exercise.findFirst({ where: { id, ...viewableBy(userId) } });
  if (!exercise) throw notFound(EXERCISE_NOT_FOUND);
  return {
    ...summary(exercise),
    category: exercise.category,
    level: exercise.level,
    force: exercise.force,
    mechanic: exercise.mechanic,
    instructions: exercise.instructions,
    images: exercise.images.map((path) =>
      exercise.createdById
        ? imageUrl(`/api/uploads/exercises/${exercise.id}`, path)
        : imageUrl("/api/exercise-images", path),
    ),
    primaryMuscles: exercise.primaryMuscles,
    secondaryMuscles: exercise.secondaryMuscles,
  };
}

/** Creates a private catalog exercise. The row and its images exist together or not at all. */
export async function createExercise(
  userId: string,
  input: CreateExerciseInput,
  files: Buffer[],
): Promise<ExerciseDetail> {
  // Check every file before writing any of them.
  const images: Image[] = files.map((data) => {
    const type = imageType(data);
    if (!type) throw badRequest(IMAGE_MESSAGE, { images: [IMAGE_MESSAGE] });
    return { data, type };
  });
  const id = randomUUID();
  const names = images.length > 0 ? await saveExerciseImages(id, images) : [];
  try {
    await prisma.exercise.create({
      data: {
        ...input,
        id,
        // The schema has already rejected names that give no slug.
        slug: exerciseSlug(input.name) as string,
        createdById: userId,
        images: names,
      },
    });
  } catch (error) {
    await removeExerciseImages(id);
    throw error;
  }
  return getExercise(userId, id);
}

/** Where an uploaded image is, for anyone who may view the exercise. */
export async function findExerciseImage(userId: string, id: string, file: string): Promise<string> {
  const exercise = await prisma.exercise.findFirst({
    where: { id, createdById: { not: null }, ...viewableBy(userId) },
    select: { images: true },
  });
  if (!exercise?.images.includes(file)) throw notFound();
  return exerciseImageDir(id);
}

interface HistorySets {
  weeks: { days: { blocks: { exercises: { sets: { id: string; status?: string }[] }[] }[] }[] }[];
}

/**
 * The moment each set last moved from Pending (or no earlier state) into Completed or Attempted,
 * read from history in sequence order (007 research R3). Entries are only read, never changed.
 */
export function performedMoments(
  entries: { createdAt: Date; snapshot: unknown }[],
): Map<string, Date> {
  const previous = new Map<string, string>();
  const moments = new Map<string, Date>();
  for (const entry of entries) {
    for (const week of (entry.snapshot as HistorySets).weeks ?? []) {
      for (const day of week.days) {
        for (const block of day.blocks) {
          for (const exercise of block.exercises) {
            for (const set of exercise.sets) {
              const status = set.status ?? "PENDING";
              const before = previous.get(set.id) ?? "PENDING";
              if (PERFORMED_STATUSES.has(status) && !PERFORMED_STATUSES.has(before)) {
                moments.set(set.id, entry.createdAt);
              }
              previous.set(set.id, status);
            }
          }
        }
      }
    }
  }
  return moments;
}

/**
 * Fills `performedAt` for sets performed before feature 007 existed. Idempotent: only sets that are
 * performed and have no date are touched. Returns the number of sets filled.
 */
export async function backfillPerformedAt(): Promise<number> {
  const programs = await prisma.program.findMany({ select: { id: true } });
  let filled = 0;
  for (const { id } of programs) {
    const undated = await prisma.exerciseSet.findMany({
      where: { ...setsOf(id), performedAt: null, status: { in: ["COMPLETED", "ATTEMPTED"] } },
      select: { id: true },
    });
    if (undated.length === 0) continue;
    const history = await prisma.programHistory.findMany({
      where: { programId: id },
      orderBy: { sequence: "asc" },
      select: { createdAt: true, snapshot: true },
    });
    const moments = performedMoments(history);
    const updates = undated.flatMap((set) => {
      const at = moments.get(set.id);
      return at ? [prisma.exerciseSet.update({ where: { id: set.id }, data: { performedAt: at } })] : [];
    });
    await prisma.$transaction(updates);
    filled += updates.length;
  }
  return filled;
}

/**
 * Brings stored programs up to the current data shape and calculation rules, and records it in
 * history (R-08). Appends only, and does nothing for a program that already matches its latest
 * entry. Returns how many were changed.
 */
export async function appendConversionEntries(): Promise<number> {
  const programs = await prisma.program.findMany({ select: { id: true, ownerId: true } });
  let converted = 0;
  for (const { id, ownerId } of programs) {
    await prisma.$transaction(
      async (tx) => {
        const last = await tx.programHistory.findFirst({
          where: { programId: id },
          orderBy: { sequence: "desc" },
        });
        if (!last) return;
        const content = applyCalculations(await loadContent(tx, { id }));
        if (canonicalJson(toSnapshot(content)) === canonicalJson(last.snapshot)) return;
        await writeTree(tx, id, content, await loadMeta(tx, id));
        // updatedAt is left alone: the user did not edit anything.
        await tx.program.update({
          where: { id },
          data: { version: { increment: 1 }, editVersion: { increment: 1 } },
        });
        await appendHistory(tx, id, ownerId, toSnapshot(await loadContent(tx, { id })));
        converted += 1;
      },
      { timeout: 20_000 },
    );
  }
  return converted;
}

/** Exercises with at least one performed set in the given programs, by name (007 FR-009). */
export async function listProgressExercises(programIds: string[]): Promise<{ exercises: ExerciseOption[] }> {
  if (programIds.length === 0) return { exercises: [] };
  const rows = await prisma.blockExercise.findMany({
    where: {
      block: { day: { week: { programId: { in: programIds } } } },
      sets: { some: { status: { in: ["COMPLETED", "ATTEMPTED"] }, performedAt: { not: null } } },
    },
    select: {
      exerciseId: true,
      exercise: { select: { name: true } },
      block: { select: { columns: { select: { type: true } } } },
    },
  });
  const byExercise = new Map<string, { name: string; types: Set<ColumnRef["type"]> }>();
  for (const row of rows) {
    const entry = byExercise.get(row.exerciseId) ?? { name: row.exercise.name, types: new Set() };
    for (const column of row.block.columns) entry.types.add(column.type);
    byExercise.set(row.exerciseId, entry);
  }
  const exercises = [...byExercise].map(([exerciseId, { name, types }]) => ({
    exerciseId,
    name,
    metrics: metricsFor(types),
  }));
  exercises.sort((a, b) => a.name.localeCompare(b.name));
  return { exercises };
}

/** Progress for one exercise over the given programs. 404 when it has no performed sets in scope. */
export async function getProgress(programIds: string[], query: ProgressQuery): Promise<ProgressResponse> {
  const { exercises } = await listProgressExercises(programIds);
  if (!exercises.some((exercise) => exercise.exerciseId === query.exerciseId)) {
    throw notFound(EXERCISE_NOT_FOUND);
  }
  const sets = await loadPerformedSets(prisma, programIds, query.exerciseId);
  return calculateProgress(sets, query);
}

export async function listOwnProgressExercises(userId: string) {
  return listProgressExercises(await ownScopeProgramIds(prisma, userId));
}

export async function getOwnProgress(userId: string, query: ProgressQuery) {
  return getProgress(await ownScopeProgramIds(prisma, userId), query);
}
