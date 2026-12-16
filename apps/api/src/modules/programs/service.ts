import { randomUUID } from "node:crypto";
import { Prisma, prisma, type Tx } from "../../db";
import { applyCalculations } from "../../lib/calc/applyCalculations";
import { computeRow } from "../../lib/calc/computeRow";
import {
  exerciseImageDir,
  type Image,
  imageType,
  removeExerciseImages,
  saveExerciseImages,
} from "../../lib/uploads/images";
import { badRequest, conflict, notFound, toFieldErrors } from "../../middleware/errorHandler";
import { IMAGE_MESSAGE } from "../../middleware/upload";
import { appendHistory } from "../history/service";
import {
  type CalcPreviewInput,
  type CalcPreviewResult,
  type Cell,
  type CreateExerciseInput,
  type CreateProgramInput,
  type ExerciseDetail,
  type ExerciseSummary,
  type Program,
  type ProgramContent,
  type ProgramListItem,
  type SaveProgramInput,
  weightIssues,
} from "./schema";
import { exerciseSlug } from "./schema";

const PROGRAM_NOT_FOUND = "Program not found.";
export const EXERCISE_NOT_FOUND = "Exercise not found.";
const CHECK_FIELDS = "Please check the highlighted fields.";

const owned = (userId: string, id: string) => ({ id, ownerId: userId, deletedAt: null });
/** The catalog a user can see: seeded exercises plus their own. */
const visibleTo = (userId: string) => ({ OR: [{ createdById: null }, { createdById: userId }] });

export async function listPrograms(userId: string): Promise<ProgramListItem[]> {
  const programs = await prisma.program.findMany({
    where: { ownerId: userId, deletedAt: null },
    orderBy: { updatedAt: "desc" },
  });
  return programs.map((p) => ({
    id: p.id,
    name: p.name,
    unitSystem: p.unitSystem,
    trainee: null,
    coach: null,
    updatedAt: p.updatedAt.toISOString(),
  }));
}

const byPosition = { orderBy: { position: "asc" } } as const;

async function loadContent(tx: Tx, where: Prisma.ProgramWhereInput): Promise<ProgramContent> {
  const program = await tx.program.findFirst({
    where,
    include: {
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
    createdAt: program.createdAt.toISOString(),
    updatedAt: program.updatedAt.toISOString(),
    name: program.name,
    unitSystem: program.unitSystem,
    dayLabeling: program.dayLabeling,
    oneRepMaxes: program.oneRepMaxes.map((orm) => ({
      exerciseId: orm.exerciseId,
      exerciseName: orm.exercise.name,
      value: orm.value.toNumber(),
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
            boundPercentageColumnClientId: column.boundPercentageColumnId,
          })),
          exercises: block.exercises.map((entry) => ({
            id: entry.id,
            exerciseId: entry.exerciseId,
            exerciseName: entry.exercise.name,
            sets: entry.sets.map((set) => ({ id: set.id, values: set.values as Record<string, Cell> })),
          })),
        })),
      })),
    })),
  };
}

/** The content fields recorded in history: no display names, ids of the program or timestamps. */
function toSnapshot(content: ProgramContent) {
  return {
    name: content.name,
    unitSystem: content.unitSystem,
    dayLabeling: content.dayLabeling,
    oneRepMaxes: content.oneRepMaxes.map(({ exerciseName: _, ...orm }) => orm),
    weeks: content.weeks.map((week) => ({
      ...week,
      days: week.days.map((day) => ({
        ...day,
        blocks: day.blocks.map((block) => ({
          ...block,
          exercises: block.exercises.map(({ exerciseName: _, ...entry }) => entry),
        })),
      })),
    })),
  };
}

export function getProgram(userId: string, id: string): Promise<ProgramContent> {
  return loadContent(prisma, owned(userId, id));
}

export function createProgram(userId: string, input: CreateProgramInput): Promise<ProgramContent> {
  return prisma.$transaction(async (tx) => {
    const { id } = await tx.program.create({ data: { ...input, ownerId: userId } });
    const content = await loadContent(tx, owned(userId, id));
    await appendHistory(tx, id, userId, toSnapshot(content));
    return content;
  });
}

/** Logical deletion only (R-10). */
export async function deleteProgram(userId: string, id: string): Promise<void> {
  const { count } = await prisma.program.updateMany({
    where: owned(userId, id),
    data: { deletedAt: new Date() },
  });
  if (count === 0) throw notFound(PROGRAM_NOT_FOUND);
}

async function assertExercisesExist(tx: Tx, userId: string, program: Program): Promise<void> {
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
    where: { id: { in: uses.map((use) => use.id) }, ...visibleTo(userId) },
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

/** Replaces the whole tree. Positions come from array order. */
async function writeTree(tx: Tx, programId: string, program: Program): Promise<void> {
  await tx.week.deleteMany({ where: { programId } });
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
        block.columns.forEach((column, position) =>
          columns.push({
            id: column.clientId,
            blockId,
            position,
            name: column.name,
            type: column.type,
            boundPercentageColumnId: column.boundPercentageColumnClientId ?? null,
          }),
        );
        block.exercises.forEach((entry, position) => {
          const blockExerciseId = entry.id ?? randomUUID();
          exercises.push({ id: blockExerciseId, blockId, position, exerciseId: entry.exerciseId });
          entry.sets.forEach((set, setPosition) =>
            sets.push({
              id: set.id ?? randomUUID(),
              blockExerciseId,
              position: setPosition,
              values: set.values as Prisma.InputJsonValue,
            }),
          );
        });
      });
    });
  });

  await tx.week.createMany({ data: weeks });
  await tx.day.createMany({ data: days });
  await tx.block.createMany({ data: blocks });
  // Percentage columns first: weight columns reference them.
  await tx.column.createMany({ data: columns.filter((c) => c.type !== "WEIGHT") });
  await tx.column.createMany({ data: columns.filter((c) => c.type === "WEIGHT") });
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

export async function saveContent(
  userId: string,
  id: string,
  input: SaveProgramInput,
): Promise<ProgramContent> {
  try {
    return await prisma.$transaction(
      async (tx) => {
        // Serialize concurrent saves of one program so versions and history stay linear.
        await tx.$queryRaw`SELECT id FROM "Program" WHERE id = ${id}::uuid FOR UPDATE`;
        const current = await tx.program.findFirst({ where: owned(userId, id) });
        if (!current) throw notFound(PROGRAM_NOT_FOUND);
        if (current.version !== input.baseVersion) {
          throw conflict("This program changed since you started editing. Reload to continue.");
        }
        if (current.unitSystem !== input.program.unitSystem) {
          throw badRequest("The unit system of a program cannot be changed.");
        }

        // Stored 1RMs have one decimal; calculate from the same value that is stored.
        const program = applyCalculations({
          ...input.program,
          oneRepMaxes: input.program.oneRepMaxes.map((orm) => ({
            ...orm,
            value: Math.round(orm.value * 10) / 10,
          })),
        });
        const issues = weightIssues(program);
        if (issues.length > 0) {
          throw badRequest(CHECK_FIELDS, toFieldErrors(issues, "program."));
        }
        await assertExercisesExist(tx, userId, program);
        await writeTree(tx, id, program);
        await tx.program.update({
          where: { id },
          data: {
            name: program.name,
            dayLabeling: program.dayLabeling,
            version: { increment: 1 },
            updatedAt: new Date(),
          },
        });
        const content = await loadContent(tx, owned(userId, id));
        await appendHistory(tx, id, userId, toSnapshot(content));
        return content;
      },
      { timeout: 20_000 },
    );
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw badRequest("The program contains duplicate identifiers. Reload and try again.");
    }
    throw error;
  }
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

export async function getExercise(userId: string, id: string): Promise<ExerciseDetail> {
  const exercise = await prisma.exercise.findFirst({ where: { id, ...visibleTo(userId) } });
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

/** Where an uploaded image is, for its creator only. */
export async function findExerciseImage(userId: string, id: string, file: string): Promise<string> {
  const exercise = await prisma.exercise.findFirst({
    where: { id, createdById: userId },
    select: { images: true },
  });
  if (!exercise?.images.includes(file)) throw notFound();
  return exerciseImageDir(id);
}

type Snapshot = {
  oneRepMaxes?: { exerciseId: string }[];
  weeks?: { days?: { blocks?: object[] }[] }[];
};

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Snapshots taken before set tables have `rows` and string exercise ids. */
function isOldShape(snapshot: Snapshot): boolean {
  return (
    !!snapshot.oneRepMaxes?.some((orm) => !UUID.test(orm.exerciseId)) ||
    !!snapshot.weeks?.some((week) =>
      week.days?.some((day) => day.blocks?.some((block) => "rows" in block)),
    )
  );
}

/**
 * Records the data conversion of migration 0002 in history (R-08). Appends only, and does
 * nothing for programs already recorded in the new shape. Returns how many were converted.
 */
export async function appendConversionEntries(): Promise<number> {
  const programs = await prisma.program.findMany({ select: { id: true, ownerId: true } });
  let converted = 0;
  for (const { id, ownerId } of programs) {
    await prisma.$transaction(async (tx) => {
      const last = await tx.programHistory.findFirst({
        where: { programId: id },
        orderBy: { sequence: "desc" },
      });
      if (!last || !isOldShape(last.snapshot as Snapshot)) return;
      // updatedAt is left alone: the user did not edit anything.
      await tx.program.update({ where: { id }, data: { version: { increment: 1 } } });
      const content = await loadContent(tx, { id });
      await appendHistory(tx, id, ownerId, toSnapshot(content));
      converted += 1;
    });
  }
  return converted;
}
