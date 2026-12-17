import { z } from "zod";

export const oneRepMaxInput = z.object({
  weight: z.number().positive("Enter a weight above 0.").max(100_000),
  reps: z.number().int("Reps must be a whole number.").min(1).max(20, "Use 1 to 20 reps."),
});

/** Weights are kg and 1RMs kg (004 contracts/api.md): the preview needs no unit system. */
export const calcPreviewInput = z.object({
  oneRepMaxes: z
    .array(z.object({ exerciseId: z.uuid(), value: z.number().positive() }))
    .max(500),
  rows: z
    .array(
      z.object({
        key: z.string().min(1),
        exerciseId: z.uuid(),
        anchor: z.enum(["percentage", "weight", "none"]),
        percentage: z.number().positive().optional(),
        weight: z.number().min(0).optional(),
        reps: z.number().int().min(1).optional(),
        rpeMode: z.enum(["computed", "manual", "none"]),
      }),
    )
    .max(10_000),
});

export type OneRepMaxInput = z.infer<typeof oneRepMaxInput>;
export type CalcPreviewInput = z.infer<typeof calcPreviewInput>;

export interface OneRepMaxResponse {
  oneRepMax: number;
  formulas: Record<string, number>;
}

export interface CalcPreviewResult {
  key: string;
  weight?: number | null;
  percentage?: number | null;
  missingOneRepMax?: boolean;
  rpe?: number | null;
}
