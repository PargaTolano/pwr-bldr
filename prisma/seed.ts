import { readFile } from "node:fs/promises";
import { join } from "node:path";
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

const prisma = new PrismaClient();
try {
  const source = JSON.parse(
    await readFile(join(dir, "dist/exercises.json"), "utf8"),
  ) as SourceExercise[];
  for (const item of source) {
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
    await prisma.exercise.upsert({
      where: { id: item.id },
      create: { id: item.id, ...data },
      update: data,
    });
  }
  console.log(`Seeded ${source.length} exercises`);
} finally {
  await prisma.$disconnect();
}
