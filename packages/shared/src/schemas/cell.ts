import { z } from "zod";

export const COLUMN_TYPES = [
  "EXERCISE",
  "SETS",
  "REPS",
  "WEIGHT",
  "PERCENTAGE",
  "RPE",
  "RIR",
] as const;

export const columnType = z.enum(COLUMN_TYPES);
export type ColumnType = z.infer<typeof columnType>;

/** Shape shared by every cell; per-type ranges are checked by `cellError`. */
export const cellSchema = z.object({
  value: z.number().nullable(),
  source: z.enum(["manual", "computed"]).optional(),
  missingOneRepMax: z.boolean().optional(),
});
export type Cell = z.infer<typeof cellSchema>;

const MAX = 100_000;
const isWhole = (n: number, min: number) => Number.isInteger(n) && n >= min && n <= MAX;

/** Returns the message for an invalid cell, or null when the cell is valid for the type. */
export function cellError(type: ColumnType, cell: Cell): string | null {
  const { value, source } = cell;
  // Only computed weight and RPE cells may be empty (for example when a 1RM is missing).
  if (value === null) {
    return source === "computed" && (type === "WEIGHT" || type === "RPE") ? null : "Enter a value.";
  }
  switch (type) {
    case "SETS":
    case "REPS":
      return isWhole(value, 1) ? null : "Enter a whole number of 1 or more.";
    case "PERCENTAGE":
      return value > 0 && value <= MAX ? null : "Enter a percentage above 0.";
    case "WEIGHT":
      return value >= 0 && value <= MAX ? null : "Weight cannot be negative.";
    case "RPE":
      return value >= 1 && value <= 10 && Number.isInteger(value * 2)
        ? null
        : "RPE must be 1 to 10, in steps of 0.5.";
    case "RIR":
      return isWhole(value, 0) ? null : "RIR must be a whole number of 0 or more.";
    case "EXERCISE":
      return "The exercise column does not take a value.";
  }
}

export const formatRpe = (value: number): string => `@${value}`;
