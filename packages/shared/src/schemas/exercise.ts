import { z } from "zod";

export const exerciseSearchQuery = z.object({
  query: z.string().max(100).default(""),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

/** Values used by the pinned free-exercise-db dataset. */
export const FORCES = ["static", "pull", "push"] as const;
export const LEVELS = ["beginner", "intermediate", "expert"] as const;
export const MECHANICS = ["isolation", "compound"] as const;
export const EQUIPMENT = [
  "medicine ball", "dumbbell", "body only", "bands", "kettlebells", "foam roll", "cable",
  "machine", "barbell", "exercise ball", "e-z curl bar", "other",
] as const;
export const CATEGORIES = [
  "powerlifting", "strength", "stretching", "cardio", "olympic weightlifting", "strongman",
  "plyometrics",
] as const;
export const MUSCLES = [
  "abdominals", "abductors", "adductors", "biceps", "calves", "chest", "forearms", "glutes",
  "hamstrings", "lats", "lower back", "middle back", "neck", "quadriceps", "shoulders", "traps",
  "triceps",
] as const;

/** The dataset's id format, or null when the name leaves no letter or digit. */
export function exerciseSlug(name: string): string | null {
  const slug = name
    .normalize("NFKD")
    .trim()
    .replace(/[\s/]+/g, "_")
    .replace(/[^A-Za-z0-9_-]/g, "");
  return /[A-Za-z0-9]/.test(slug) ? slug : null;
}

const muscles = z
  .array(z.enum(MUSCLES))
  .refine((list) => new Set(list).size === list.length, "Choose each muscle once.")
  .default([]);

export const createExerciseInput = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Name the exercise.")
    .max(100, "Use at most 100 characters.")
    .refine((name) => exerciseSlug(name) !== null, "Use at least one letter or number."),
  instructions: z
    .array(z.string().trim().min(1).max(500, "Use at most 500 characters per step."))
    .max(30, "Use at most 30 steps.")
    .default([]),
  equipment: z.enum(EQUIPMENT).nullish(),
  category: z.enum(CATEGORIES).nullish(),
  level: z.enum(LEVELS).nullish(),
  force: z.enum(FORCES).nullish(),
  mechanic: z.enum(MECHANICS).nullish(),
  primaryMuscles: muscles,
  secondaryMuscles: muscles,
});

export type CreateExerciseInput = z.infer<typeof createExerciseInput>;

export interface ExerciseSummary {
  id: string;
  name: string;
  equipment: string | null;
  custom: boolean;
}

export interface ExerciseDetail extends ExerciseSummary {
  category: string | null;
  level: string | null;
  force: string | null;
  mechanic: string | null;
  instructions: string[];
  images: string[];
  primaryMuscles: string[];
  secondaryMuscles: string[];
}
