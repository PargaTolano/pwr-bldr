import { z } from "zod";

export const exerciseSearchQuery = z.object({
  query: z.string().max(100).default(""),
  limit: z.coerce.number().int().min(1).max(50).default(20),
});

export interface ExerciseSummary {
  id: string;
  name: string;
  equipment: string | null;
}

export interface ExerciseDetail extends ExerciseSummary {
  instructions: string[];
  images: string[];
  primaryMuscles: string[];
  secondaryMuscles: string[];
}
