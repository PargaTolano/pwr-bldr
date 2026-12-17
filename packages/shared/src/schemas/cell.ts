import { z } from "zod";

export const COLUMN_TYPES = [
  "REPS",
  "WEIGHT",
  "PERCENTAGE",
  "RPE",
  "RIR",
  "TIME",
  "DISTANCE",
  "POWER",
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
  // Only computed cells may be empty (for example when a 1RM is missing).
  if (value === null) {
    return source === "computed" && (type === "WEIGHT" || type === "PERCENTAGE" || type === "RPE")
      ? null
      : "Enter a value.";
  }
  switch (type) {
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
    case "TIME":
      return isHundredths(value) ? null : "Enter a time from 0:00 to 999:59.99.";
    case "DISTANCE":
      return value < 0 ? "Distance cannot be negative." : value <= MAX ? null : "Distance is too large.";
    case "POWER":
      return isWhole(value, 0) ? null : "Enter a whole number of watts, 0 or more.";
  }
}

/** Time is stored in seconds, in whole hundredths, from 0 to 999:59.99 (004 FR-002). */
const MAX_TIME = 59_999.99;
const isHundredths = (seconds: number) =>
  seconds >= 0 &&
  seconds <= MAX_TIME &&
  Math.abs(seconds * 100 - Math.round(seconds * 100)) < 1e-6;

/**
 * Reads a time typed as `m:ss`, `m:ss.t`, `m:ss.tt`, or plain seconds (`90`, `10.5`) and returns
 * the seconds, or null when the text is not a valid time (004 FR-002).
 */
export function parseTime(text: string): number | null {
  const input = text.trim();
  const clock = /^(\d{1,3}):([0-5]?\d)(?:\.(\d{1,2}))?$/.exec(input);
  let seconds: number | null = null;
  if (clock) {
    const [, minutes, whole, fraction] = clock;
    const tenths = fraction ? Number(`0.${fraction}`) : 0;
    seconds = Number(minutes) * 60 + Number(whole) + tenths;
  } else if (/^\d+(?:\.\d{1,2})?$/.test(input)) {
    seconds = Number(input);
  }
  if (seconds === null) return null;
  const rounded = Math.round(seconds * 100) / 100;
  return isHundredths(rounded) ? rounded : null;
}

/** Shows seconds as `m:ss`, with hundredths only when the value has a fraction (004 FR-002). */
export function formatTime(seconds: number): string {
  const total = Math.round(seconds * 100);
  const wholeSeconds = Math.floor(total / 100);
  const hundredths = total % 100;
  const minutes = Math.floor(wholeSeconds / 60);
  const clock = `${minutes}:${String(wholeSeconds % 60).padStart(2, "0")}`;
  return hundredths === 0 ? clock : `${clock}.${String(hundredths).padStart(2, "0")}`;
}

export const formatRpe = (value: number): string => `@${value}`;
