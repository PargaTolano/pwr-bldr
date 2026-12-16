import { readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  CATEGORIES,
  EQUIPMENT,
  FORCES,
  LEVELS,
  MECHANICS,
  MUSCLES,
} from "../packages/shared/src/schemas/exercise";
import { PrismaClient } from "./generated/index.js";

interface SourceExercise {
  id: string;
  name: string;
  instructions?: string[];
  images?: string[];
  equipment?: string | null;
  category?: string | null;
  level?: string | null;
  force?: string | null;
  mechanic?: string | null;
  primaryMuscles?: string[];
  secondaryMuscles?: string[];
}

const dir = process.env.EXERCISE_DATA_DIR;
if (!dir) throw new Error("EXERCISE_DATA_DIR is not set");

/** The app validates against these lists, so an unknown value must not be seeded. */
function check(item: SourceExercise) {
  const fields: [readonly string[], (string | null | undefined)[]][] = [
    [EQUIPMENT, [item.equipment]],
    [CATEGORIES, [item.category]],
    [LEVELS, [item.level]],
    [FORCES, [item.force]],
    [MECHANICS, [item.mechanic]],
    [MUSCLES, [...(item.primaryMuscles ?? []), ...(item.secondaryMuscles ?? [])]],
  ];
  for (const [allowed, values] of fields) {
    for (const value of values) {
      if (value && !allowed.includes(value)) {
        throw new Error(`Unknown value "${value}" in exercise "${item.name}"`);
      }
    }
  }
}

const prisma = new PrismaClient();
try {
  const source = JSON.parse(
    await readFile(join(dir, "dist/exercises.json"), "utf8"),
  ) as SourceExercise[];
  const seeded = await prisma.exercise.findMany({
    where: { createdById: null },
    select: { id: true, slug: true },
  });
  const ids = new Map(seeded.map((exercise) => [exercise.slug, exercise.id]));
  for (const item of source) {
    check(item);
    const data = {
      name: item.name,
      instructions: item.instructions ?? [],
      images: item.images ?? [],
      equipment: item.equipment ?? null,
      category: item.category ?? null,
      level: item.level ?? null,
      force: item.force ?? null,
      mechanic: item.mechanic ?? null,
      primaryMuscles: item.primaryMuscles ?? [],
      secondaryMuscles: item.secondaryMuscles ?? [],
    };
    const id = ids.get(item.id);
    if (id) await prisma.exercise.update({ where: { id }, data });
    else await prisma.exercise.create({ data: { slug: item.id, ...data } });
  }
  console.log(`Seeded ${source.length} exercises`);
} finally {
  await prisma.$disconnect();
}
