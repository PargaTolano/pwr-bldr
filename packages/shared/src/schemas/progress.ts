import { z } from "zod";

/** Feature 007: progress analytics. Query rules are shared by the API and the web (constitution). */

export const GRANULARITIES = ["day", "week", "month"] as const;
export type Granularity = (typeof GRANULARITIES)[number];

export const PROGRESS_METRICS = ["volume", "topSet", "reps", "distance", "time", "power"] as const;
export type ProgressMetric = (typeof PROGRESS_METRICS)[number];

/** The longest window a request may ask for (research R9, data-model validation). */
export const MAX_WINDOW_DAYS = 3660;

const MS_PER_DAY = 86_400_000;

/** A calendar date as YYYY-MM-DD that exists (no 2026-02-30). */
const calendarDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "Use a date as YYYY-MM-DD.")
  .refine((value) => {
    const date = new Date(`${value}T00:00:00Z`);
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
  }, "Use a date that exists.");

/** An IANA time zone name the platform accepts. */
export const timeZoneName = z.string().refine((value) => {
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}, "Use a valid time zone.");

/** Whole days between two YYYY-MM-DD dates, `to` minus `from`. */
export function daysBetween(from: string, to: string): number {
  return Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / MS_PER_DAY);
}

const boolFlag = z
  .enum(["true", "false"])
  .optional()
  .transform((value) => value === "true");

/**
 * Query for the progress routes. `from` may be omitted only with `all=true`. Every window is
 * checked here, so a From after To is refused before anything is calculated (FR-012).
 */
export const progressQuery = z
  .object({
    exerciseId: z.uuid(),
    granularity: z.enum(GRANULARITIES),
    all: boolFlag,
    from: calendarDate.optional(),
    to: calendarDate,
    timeZone: timeZoneName,
  })
  .superRefine((query, ctx) => {
    if (!query.all && query.from === undefined) {
      ctx.addIssue({ code: "custom", path: ["from"], message: "Choose a start date." });
      return;
    }
    if (query.from === undefined) return;
    if (query.from >= query.to) {
      ctx.addIssue({ code: "custom", path: ["from"], message: "From must be before To" });
    } else if (daysBetween(query.from, query.to) > MAX_WINDOW_DAYS) {
      ctx.addIssue({ code: "custom", path: ["from"], message: "Choose a window of 10 years or less." });
    }
  });
export type ProgressQuery = z.infer<typeof progressQuery>;

/** Query for the coach's trainee list: the browser sends its own "today" (research R5). */
export const traineesQuery = z.object({
  today: calendarDate,
  timeZone: timeZoneName,
});
export type TraineesQuery = z.infer<typeof traineesQuery>;

export interface ExerciseOption {
  exerciseId: string;
  name: string;
  metrics: ProgressMetric[];
}

export interface Period {
  start: string;
  partial: boolean;
  sessions: number;
  completed: number;
  attempted: number;
  e1rm: number | null;
  volumeKg: number | null;
  volumeChange: number | null;
  topSet: { weightKg: number; reps: number } | null;
  totalReps: number | null;
  distanceM: number | null;
  timeS: number | null;
  powerW: number | null;
  rpe: number | null;
  prescribedRpe: number | null;
}

export interface Summary {
  sessions: number;
  completed: number;
  performed: number;
  e1rm: number | null;
  e1rmChange: number | null;
  volumeKg: number | null;
  volumeChange: number | null;
  completionRate: number | null;
  completionChange: number | null;
  rpe: number | null;
  prescribedRpe: number | null;
}

export interface ProgressResponse {
  window: { from: string; to: string; previous: { from: string; to: string } | null };
  summary: Summary;
  periods: Period[];
}

export interface TraineeSummary {
  userId: string;
  email: string;
  /** Without "@". */
  handle: string;
  pictureUrl: string | null;
  deleted: boolean;
  programs: { id: string; name: string }[];
  lastSessionAt: string | null;
  trainedThisWeek: boolean;
  inactive: boolean;
  completionRate: number | null;
}

/** Someone who asks the coach for coaching (009 US9). */
export interface CoachingRequest {
  id: string;
  /** Without "@". */
  handle: string;
  createdAt: string;
}

export interface TraineesResponse {
  isCoach: boolean;
  counts: { all: number; thisWeek: number; inactive: number };
  trainees: TraineeSummary[];
  /** Those not answered yet, newest first. */
  requests: CoachingRequest[];
}
