import { fromKg, fromMeters, type Granularity, type WeightUnit, type DistanceUnit } from "@pwr-bldr/shared";

export const DASH = "—";
const MINUS = "−";

const round1 = (value: number) => Math.round(value * 10) / 10;
/** One decimal, none when whole ("118.4", "100"). */
export const num = (value: number | null | undefined, digits = 1): string => {
  if (value === null || value === undefined) return DASH;
  const factor = 10 ** digits;
  const rounded = Math.round(value * factor) / factor;
  return rounded.toLocaleString("en-US", { maximumFractionDigits: digits, useGrouping: false });
};

export const formatWeight = (kg: number | null | undefined, unit: WeightUnit): string =>
  kg === null || kg === undefined ? DASH : `${num(fromKg(kg, unit))} ${unit}`;

/** Volume load in tonnes, or thousand pounds when the weight unit is lbs (research R9). */
export const formatVolume = (kg: number | null | undefined, unit: WeightUnit): string => {
  if (kg === null || kg === undefined) return DASH;
  return unit === "lbs" ? `${num(fromKg(kg, "lbs") / 1000)} k lb` : `${num(kg / 1000)} t`;
};

export const signed = (value: number, text: string): string =>
  `${value < 0 ? MINUS : "+"}${text.replace("-", "")}`;

export const formatPercentChange = (value: number | null | undefined): string =>
  value === null || value === undefined ? DASH : signed(value, `${num(Math.abs(value))}%`);

export const formatPoints = (value: number | null | undefined): string =>
  value === null || value === undefined ? DASH : signed(value, `${Math.round(Math.abs(value))} pts`);

export const formatPercent = (value: number | null | undefined): string =>
  value === null || value === undefined ? DASH : `${Math.round(value)}%`;

export const formatWeightChange = (kg: number | null | undefined, unit: WeightUnit): string =>
  kg === null || kg === undefined ? DASH : signed(kg, `${num(Math.abs(fromKg(kg, unit)))} ${unit}`);

/** "+0.2 vs plan 7.4" */
export function formatRpeDiff(rpe: number | null, prescribed: number | null): string {
  if (rpe === null || prescribed === null) return DASH;
  return `${signed(round1(rpe - prescribed), num(Math.abs(round1(rpe - prescribed))))} vs plan ${num(prescribed)}`;
}

export const formatTopSet = (top: { weightKg: number; reps: number } | null, unit: WeightUnit): string =>
  top ? `${num(fromKg(top.weightKg, unit))} ${unit} × ${top.reps}` : DASH;

export const formatDistance = (m: number | null, unit: DistanceUnit): string =>
  m === null ? DASH : `${num(fromMeters(m, unit))} ${unit}`;

export function formatTime(seconds: number | null): string {
  if (seconds === null) return DASH;
  const s = Math.round(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rest = String(s % 60).padStart(2, "0");
  return h > 0 ? `${h}:${String(m).padStart(2, "0")}:${rest}` : `${m}:${rest}`;
}

export const formatPower = (w: number | null): string => (w === null ? DASH : `${num(w, 0)} W`);

const utc = (date: string) => new Date(`${date}T00:00:00Z`);
const fmt = (date: string, options: Intl.DateTimeFormatOptions) =>
  utc(date).toLocaleDateString("en-US", { timeZone: "UTC", ...options });

/** "Sep 28 – Dec 20, 2026" (both years when they differ). */
export function formatRangeLabel(from: string, to: string): string {
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  const start = fmt(from, sameYear ? { month: "short", day: "numeric" } : { month: "short", day: "numeric", year: "numeric" });
  return `${start} – ${fmt(to, { month: "short", day: "numeric", year: "numeric" })}`;
}

/** Axis and row label of a period: a day, the Monday of a week, or a month. */
export function periodLabel(start: string, granularity: Granularity): string {
  if (granularity === "month") return fmt(start, { month: "short", year: "numeric" });
  return fmt(start, { month: "short", day: "numeric" });
}

/** Tooltip heading: "WEEK OF DEC 7". */
export function periodHeading(start: string, granularity: Granularity): string {
  const label = periodLabel(start, granularity);
  return (granularity === "week" ? `Week of ${label}` : label).toUpperCase();
}

export const TABLE_TITLE: Record<Granularity, string> = {
  day: "Day by day",
  week: "Week by week",
  month: "Month by month",
};
export const PERIOD_COLUMN: Record<Granularity, string> = { day: "Day", week: "Week", month: "Month" };

/** Summary line under the title (FR-014). */
export const summaryLine = (s: { sessions: number; completed: number; performed: number }, from: string, to: string) =>
  `${s.sessions} sessions · ${s.completed} of ${s.performed} sets completed · ${formatRangeLabel(from, to)}`;
