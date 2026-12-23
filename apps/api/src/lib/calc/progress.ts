import {
  type Cell,
  daysBetween,
  type ExerciseOption,
  type Granularity,
  type Period,
  type ProgressMetric,
  type ProgressQuery,
  type ProgressResponse,
  type Summary,
} from "@pwr-bldr/shared";
import { estimateOneRepMax } from "./oneRepMax";
import type { Tx } from "../../db";

/**
 * Feature 007 progress analytics. Pure calculation lives here; reading the sets is at the bottom.
 * Values are stored units: kg, m, s, W. The browser converts for display (R-11).
 */

export interface PerformedSet {
  programId: string;
  exerciseId: string;
  status: "COMPLETED" | "ATTEMPTED";
  performedAt: Date;
  reps: number | null;
  weightKg: number | null;
  distanceM: number | null;
  timeS: number | null;
  powerW: number | null;
  rpe: number | null;
  prescribedRpe: number | null;
}

export interface ColumnRef {
  id: string;
  type: "REPS" | "WEIGHT" | "PERCENTAGE" | "RPE" | "RIR" | "TIME" | "DISTANCE" | "POWER";
}

export interface SetRow {
  programId: string;
  exerciseId: string;
  status: "COMPLETED" | "ATTEMPTED" | "PENDING";
  performedAt: Date | null;
  values: Record<string, Cell | undefined>;
  performed: Record<string, number | null | undefined>;
  columns: ColumnRef[];
}

const numeric = (value: unknown): number | null =>
  typeof value === "number" && Number.isFinite(value) ? value : null;

/**
 * Turns one stored set into the values analytics use (FR-008, research R9). A performed value wins.
 * On a Completed set an empty performed value takes the planned value; on an Attempted set it stays
 * empty. Pending sets and sets with no date are not performed and are dropped.
 */
export function toPerformedSet(row: SetRow): PerformedSet | null {
  if (row.status === "PENDING" || row.performedAt === null) return null;
  const value = (type: ColumnRef["type"]): number | null => {
    const column = row.columns.find((candidate) => candidate.type === type);
    if (!column) return null;
    const performed = numeric(row.performed[column.id]);
    if (performed !== null) return performed;
    return row.status === "COMPLETED" ? numeric(row.values[column.id]?.value) : null;
  };
  const planned = (type: ColumnRef["type"]): number | null => {
    const column = row.columns.find((candidate) => candidate.type === type);
    return column ? numeric(row.values[column.id]?.value) : null;
  };
  return {
    programId: row.programId,
    exerciseId: row.exerciseId,
    status: row.status,
    performedAt: row.performedAt,
    reps: value("REPS"),
    weightKg: value("WEIGHT"),
    distanceM: value("DISTANCE"),
    timeS: value("TIME"),
    powerW: value("POWER"),
    rpe: value("RPE"),
    prescribedRpe: planned("RPE"),
  };
}

const PERFORMED = ["COMPLETED", "ATTEMPTED"] as const;

/**
 * The performed sets of one exercise across the given programs (FR-007). Only Completed and
 * Attempted sets with a performed date count (FR-005, FR-006).
 */
export async function loadPerformedSets(
  db: Pick<Tx, "exerciseSet">,
  programIds: string[],
  exerciseId: string,
): Promise<PerformedSet[]> {
  if (programIds.length === 0) return [];
  const rows = await db.exerciseSet.findMany({
    where: {
      status: { in: [...PERFORMED] },
      performedAt: { not: null },
      blockExercise: {
        exerciseId,
        block: { day: { week: { programId: { in: programIds } } } },
      },
    },
    select: {
      status: true,
      performedAt: true,
      values: true,
      performed: true,
      blockExercise: {
        select: {
          exerciseId: true,
          block: {
            select: {
              columns: { select: { id: true, type: true } },
              day: { select: { week: { select: { programId: true } } } },
            },
          },
        },
      },
    },
  });
  return rows.flatMap((row) => {
    const set = toPerformedSet({
      programId: row.blockExercise.block.day.week.programId,
      exerciseId: row.blockExercise.exerciseId,
      status: row.status as "COMPLETED" | "ATTEMPTED",
      performedAt: row.performedAt,
      values: row.values as Record<string, Cell | undefined>,
      performed: row.performed as Record<string, number | null | undefined>,
      columns: row.blockExercise.block.columns as ColumnRef[],
    });
    return set ? [set] : [];
  });
}

// ---------------------------------------------------------------------------------------------
// Pure calculation: windows, periods and the summary (research R9, data-model "Derived").
// ---------------------------------------------------------------------------------------------

const MS_PER_DAY = 86_400_000;
const round1 = (value: number): number => Math.round(value * 10) / 10;
const sum = (values: number[]): number | null => (values.length ? values.reduce((a, b) => a + b, 0) : null);
const mean = (values: number[]): number | null => {
  const total = sum(values);
  return total === null ? null : total / values.length;
};

/** The local calendar date (YYYY-MM-DD) of an instant in a time zone. */
export function localDate(instant: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(instant);
  const part = (type: string) => parts.find((candidate) => candidate.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(`${date}T00:00:00Z`) + days * MS_PER_DAY).toISOString().slice(0, 10);
}

/** The first day of the period that holds `date`: itself, its Monday, or the first of its month. */
export function periodStart(date: string, granularity: Granularity): string {
  if (granularity === "day") return date;
  if (granularity === "month") return `${date.slice(0, 7)}-01`;
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  return addDays(date, -((weekday + 6) % 7));
}

/** The last day of the period that starts on `start`. */
export function periodEnd(start: string, granularity: Granularity): string {
  if (granularity === "day") return start;
  if (granularity === "week") return addDays(start, 6);
  const next = new Date(`${start}T00:00:00Z`);
  next.setUTCMonth(next.getUTCMonth() + 1);
  return addDays(next.toISOString().slice(0, 10), -1);
}

export interface Window {
  from: string;
  to: string;
  previous: { from: string; to: string } | null;
}

/**
 * Resolves the window. With `all` it starts at the first performed date in scope (or at `to` when
 * there is none) and has no previous window. Otherwise the previous window has the same number of
 * days and ends the day before `from`.
 */
export function resolveWindow(
  query: Pick<ProgressQuery, "from" | "to" | "all" | "timeZone">,
  sets: PerformedSet[],
): Window {
  if (query.all) {
    const dates = sets.map((set) => localDate(set.performedAt, query.timeZone)).sort();
    const first = dates[0] && dates[0] <= query.to ? dates[0] : query.to;
    return { from: first, to: query.to, previous: null };
  }
  const from = query.from as string;
  const length = daysBetween(from, query.to) + 1;
  const previousTo = addDays(from, -1);
  return { from, to: query.to, previous: { from: addDays(previousTo, -(length - 1)), to: previousTo } };
}

interface Dated extends PerformedSet {
  date: string;
}

const inRange = (sets: Dated[], from: string, to: string) =>
  sets.filter((set) => set.date >= from && set.date <= to);

const withDates = (sets: PerformedSet[], timeZone: string): Dated[] =>
  sets.map((set) => ({ ...set, date: localDate(set.performedAt, timeZone) }));

function e1rmOf(set: PerformedSet): number | null {
  if (set.weightKg === null || set.reps === null) return null;
  if (!(set.weightKg > 0) || !Number.isInteger(set.reps) || set.reps < 1 || set.reps > 20) return null;
  return estimateOneRepMax(set.weightKg, set.reps).oneRepMax;
}

const volumeOf = (sets: PerformedSet[]): number | null =>
  sum(
    sets.flatMap((set) =>
      set.reps !== null && set.weightKg !== null ? [set.reps * set.weightKg] : [],
    ),
  );

/** Mean performed and mean prescribed RPE over the sets that have both (research R9). */
function rpeOf(sets: PerformedSet[]): { rpe: number | null; prescribedRpe: number | null } {
  const both = sets.filter((set) => set.rpe !== null && set.prescribedRpe !== null);
  return {
    rpe: mean(both.map((set) => set.rpe as number)),
    prescribedRpe: mean(both.map((set) => set.prescribedRpe as number)),
  };
}

const percentChange = (value: number | null, before: number | null): number | null =>
  value === null || before === null || before === 0 ? null : round1(((value - before) / before) * 100);

function topSetOf(sets: PerformedSet[]): Period["topSet"] {
  let best: Period["topSet"] = null;
  for (const set of sets) {
    if (set.weightKg === null || set.reps === null) continue;
    if (!best || set.weightKg > best.weightKg || (set.weightKg === best.weightKg && set.reps > best.reps)) {
      best = { weightKg: set.weightKg, reps: set.reps };
    }
  }
  return best;
}

/**
 * One row per day, Monday week or month in the window, oldest first, empty ones included
 * (FR-026). Only sets whose local date is inside the window count.
 */
export function buildPeriods(
  allSets: PerformedSet[],
  window: Pick<Window, "from" | "to">,
  granularity: Granularity,
  timeZone: string,
): Period[] {
  const sets = inRange(withDates(allSets, timeZone), window.from, window.to);
  const byStart = new Map<string, Dated[]>();
  for (const set of sets) {
    const key = periodStart(set.date, granularity);
    byStart.set(key, [...(byStart.get(key) ?? []), set]);
  }
  const periods: Period[] = [];
  let start = periodStart(window.from, granularity);
  while (start <= window.to) {
    const members = byStart.get(start) ?? [];
    const end = periodEnd(start, granularity);
    const e1rms = members.flatMap((set) => {
      const value = e1rmOf(set);
      return value === null ? [] : [value];
    });
    periods.push({
      start,
      partial: window.to >= start && window.to < end,
      sessions: new Set(members.map((set) => set.date)).size,
      completed: members.filter((set) => set.status === "COMPLETED").length,
      attempted: members.filter((set) => set.status === "ATTEMPTED").length,
      e1rm: e1rms.length ? Math.max(...e1rms) : null,
      volumeKg: volumeOf(members),
      volumeChange: null,
      topSet: topSetOf(members),
      totalReps: sum(members.flatMap((set) => (set.reps === null ? [] : [set.reps]))),
      distanceM: sum(members.flatMap((set) => (set.distanceM === null ? [] : [set.distanceM]))),
      timeS: sum(members.flatMap((set) => (set.timeS === null ? [] : [set.timeS]))),
      powerW: mean(members.flatMap((set) => (set.powerW === null ? [] : [set.powerW]))),
      ...rpeOf(members),
    });
    start = addDays(end, 1);
  }
  return periods.map((period, index) => ({
    ...period,
    volumeChange: index === 0 ? null : percentChange(period.volumeKg, periods[index - 1]?.volumeKg ?? null),
  }));
}

interface Totals {
  sessions: number;
  completed: number;
  performed: number;
  volumeKg: number | null;
  completionRate: number | null;
}

function totals(sets: Dated[]): Totals {
  const completed = sets.filter((set) => set.status === "COMPLETED").length;
  return {
    sessions: new Set(sets.map((set) => set.date)).size,
    completed,
    performed: sets.length,
    volumeKg: volumeOf(sets),
    completionRate: sets.length ? round1((completed / sets.length) * 100) : null,
  };
}

/**
 * The window summary (research R9). `previous` is null for All, and then the changes against it are
 * null. The 1RM change runs inside the window, from the first period with a value to the last one
 * (FR-016), so All has it too.
 */
export function summarize(
  allSets: PerformedSet[],
  window: Window,
  periods: Period[],
  timeZone: string,
): Summary {
  const dated = withDates(allSets, timeZone);
  const now = totals(inRange(dated, window.from, window.to));
  const before = window.previous ? totals(inRange(dated, window.previous.from, window.previous.to)) : null;
  const withE1rm = periods.flatMap((period) => (period.e1rm === null ? [] : [period.e1rm]));
  const first = withE1rm[0];
  const last = withE1rm[withE1rm.length - 1];
  const rpe = rpeOf(inRange(dated, window.from, window.to));
  return {
    sessions: now.sessions,
    completed: now.completed,
    performed: now.performed,
    e1rm: withE1rm.length ? Math.max(...withE1rm) : null,
    e1rmChange: first !== undefined && last !== undefined ? round1(last - first) : null,
    volumeKg: now.volumeKg,
    volumeChange: before ? percentChange(now.volumeKg, before.volumeKg) : null,
    completionRate: now.completionRate,
    completionChange:
      before && now.completionRate !== null && before.completionRate !== null
        ? round1(now.completionRate - before.completionRate)
        : null,
    rpe: rpe.rpe === null ? null : round1(rpe.rpe),
    prescribedRpe: rpe.prescribedRpe === null ? null : round1(rpe.prescribedRpe),
  };
}

/** The whole response for one exercise, from its performed sets (all time) and the query. */
export function calculateProgress(sets: PerformedSet[], query: ProgressQuery): ProgressResponse {
  const window = resolveWindow(query, sets);
  const periods = buildPeriods(sets, window, query.granularity, query.timeZone);
  return { window, summary: summarize(sets, window, periods, query.timeZone), periods };
}

/** Which metrics an exercise supports, from the column types seen in its in-scope blocks (R9). */
export function metricsFor(columnTypes: Set<ColumnRef["type"]>): ProgressMetric[] {
  const has = (type: ColumnRef["type"]) => columnTypes.has(type);
  const metrics: ProgressMetric[] = [];
  if (has("WEIGHT") && has("REPS")) metrics.push("volume", "topSet");
  if (has("REPS")) metrics.push("reps");
  if (has("DISTANCE")) metrics.push("distance");
  if (has("TIME")) metrics.push("time");
  if (has("POWER")) metrics.push("power");
  return metrics;
}

export type { ExerciseOption };
