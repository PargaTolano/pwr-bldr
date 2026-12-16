import { randomUUID } from "node:crypto";
import { Prisma, prisma, type Tx } from "../../db";
import { applyCalculations } from "../../lib/calc/applyCalculations";
import { computeRow } from "../../lib/calc/computeRow";
import { badRequest, conflict, notFound, toFieldErrors } from "../../middleware/errorHandler";
import { appendHistory } from "../history/service";
import {
  type CalcPreviewInput,
  type CalcPreviewResult,
  type Cell,
  type CreateProgramInput,
  type ExerciseDetail,
  type ExerciseSummary,
  type Program,
  type ProgramContent,
  type ProgramListItem,
  type SaveProgramInput,
  weightIssues,
} from "./schema";

const PROGRAM_NOT_FOUND = "Program not found.";
const CHECK_FIELDS = "Please check the highlighted fields.";

const owned = (userId: string, id: string) => ({ id, ownerId: userId, deletedAt: null });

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

async function loadContent(tx: Tx, userId: string, id: string): Promise<ProgramContent> {
  const program = await tx.program.findFirst({
    where: owned(userId, id),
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
                  rows: { ...byPosition, include: { exercise: { select: { name: true } } } },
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
          rows: block.rows.map((row) => ({
            id: row.id,
            exerciseId: row.exerciseId,
            exerciseName: row.exercise.name,
            values: row.values as Record<string, Cell>,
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
          rows: block.rows.map(({ exerciseName: _, ...row }) => row),
        })),
      })),
    })),
  };
}

export function getProgram(userId: string, id: string): Promise<ProgramContent> {
  return loadContent(prisma, userId, id);
}

export function createProgram(userId: string, input: CreateProgramInput): Promise<ProgramContent> {
  return prisma.$transaction(async (tx) => {
    const { id } = await tx.program.create({ data: { ...input, ownerId: userId } });
    const content = await loadContent(tx, userId, id);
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

async function assertExercisesExist(tx: Tx, program: Program): Promise<void> {
  const uses: { id: string; path: string }[] = program.oneRepMaxes.map((orm, i) => ({
    id: orm.exerciseId,
    path: `program.oneRepMaxes.${i}.exerciseId`,
  }));
  program.weeks.forEach((week, w) =>
    week.days.forEach((day, d) =>
      day.blocks.forEach((block, b) =>
        block.rows.forEach((row, r) =>
          uses.push({
            id: row.exerciseId,
            path: `program.weeks.${w}.days.${d}.blocks.${b}.rows.${r}.exerciseId`,
          }),
        ),
      ),
    ),
  );
  const found = await tx.exercise.findMany({
    where: { id: { in: uses.map((use) => use.id) } },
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
  const rows: Prisma.RowCreateManyInput[] = [];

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
        block.rows.forEach((row, position) =>
          rows.push({
            id: row.id ?? randomUUID(),
            blockId,
            position,
            exerciseId: row.exerciseId,
            values: row.values as Prisma.InputJsonValue,
          }),
        );
      });
    });
  });

  await tx.week.createMany({ data: weeks });
  await tx.day.createMany({ data: days });
  await tx.block.createMany({ data: blocks });
  // Percentage columns first: weight columns reference them.
  await tx.column.createMany({ data: columns.filter((c) => c.type !== "WEIGHT") });
  await tx.column.createMany({ data: columns.filter((c) => c.type === "WEIGHT") });
  await tx.row.createMany({ data: rows });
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
        await assertExercisesExist(tx, program);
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
        const content = await loadContent(tx, userId, id);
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

export function searchExercises(query: string, limit: number): Promise<ExerciseSummary[]> {
  // Escape LIKE wildcards so they match literally.
  const term = query.trim().replace(/[\\%_]/g, "\\$&");
  return prisma.exercise.findMany({
    where: term ? { name: { contains: term, mode: "insensitive" } } : {},
    orderBy: { name: "asc" },
    take: limit,
    select: { id: true, name: true, equipment: true },
  });
}

export async function getExercise(id: string): Promise<ExerciseDetail> {
  const exercise = await prisma.exercise.findUnique({ where: { id } });
  if (!exercise) throw notFound("Exercise not found.");
  return {
    id: exercise.id,
    name: exercise.name,
    equipment: exercise.equipment,
    instructions: exercise.instructions,
    images: exercise.images.map(
      (path) => `/api/exercise-images/${path.split("/").map(encodeURIComponent).join("/")}`,
    ),
    primaryMuscles: exercise.primaryMuscles,
    secondaryMuscles: exercise.secondaryMuscles,
  };
}
