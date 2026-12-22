import { fromKg, fromMeters, type Granularity, type Period, type WeightUnit, type DistanceUnit } from "@pwr-bldr/shared";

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

/** Always one decimal, as the tiles, tooltip and table draw calculated values ("115.0", "+6.0%"). */
export const fixed1 = (value: number): string => (Math.round(value * 10) / 10).toFixed(1);

export const formatWeight = (kg: number | null | undefined, unit: WeightUnit): string =>
  kg === null || kg === undefined ? DASH : `${fixed1(fromKg(kg, unit))} ${unit}`;

/** Volume load in tonnes, or thousand pounds when the weight unit is lbs (research R9). */
export const formatVolume = (kg: number | null | undefined, unit: WeightUnit): string => {
  if (kg === null || kg === undefined) return DASH;
  return unit === "lbs" ? `${fixed1(fromKg(kg, "lbs") / 1000)} k lb` : `${fixed1(kg / 1000)} t`;
};

export const signed = (value: number, text: string): string =>
  `${value < 0 ? MINUS : "+"}${text.replace("-", "")}`;

export const formatPercentChange = (value: number | null | undefined): string =>
  value === null || value === undefined ? DASH : signed(value, `${fixed1(Math.abs(value))}%`);

export const formatPoints = (value: number | null | undefined): string =>
  value === null || value === undefined ? DASH : signed(value, `${Math.round(Math.abs(value))} pts`);

export const formatPercent = (value: number | null | undefined): string =>
  value === null || value === undefined ? DASH : `${Math.round(value)}%`;

export const formatWeightChange = (kg: number | null | undefined, unit: WeightUnit): string =>
  kg === null || kg === undefined ? DASH : signed(kg, `${fixed1(Math.abs(fromKg(kg, unit)))} ${unit}`);

/** Performed minus prescribed RPE, or null when either is missing. */
export const rpeDiff = (rpe: number | null, prescribed: number | null): number | null =>
  rpe === null || prescribed === null ? null : round1(rpe - prescribed);

export const formatRpe = (value: number | null): string => (value === null ? DASH : fixed1(value));

/** Text colour of a change: up in primary, down in warning (as drawn), none or unknown muted. */
export const changeTone = (change: number | null | undefined): string =>
  !change ? "text-text-muted" : change > 0 ? "text-primary" : "text-warning";

/** A weight that was lifted, not calculated: no trailing ".0" ("102.5 kg", "90 kg"). */
export const formatLoad = (kg: number | null, unit: WeightUnit): string =>
  kg === null ? DASH : `${num(fromKg(kg, unit))} ${unit}`;

export const formatTopSet = (top: { weightKg: number; reps: number } | null, unit: WeightUnit): string =>
  top ? `${formatLoad(top.weightKg, unit)} × ${top.reps}` : DASH;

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

/** "Sep 28, 2026" */
export const formatDay = (date: string): string => fmt(date, { month: "short", day: "numeric", year: "numeric" });

/** "Sep 28 – Dec 20, 2026" (both years when they differ). */
export function formatRangeLabel(from: string, to: string): string {
  const sameYear = from.slice(0, 4) === to.slice(0, 4);
  const start = fmt(from, sameYear ? { month: "short", day: "numeric" } : { month: "short", day: "numeric", year: "numeric" });
  return `${start} – ${formatDay(to)}`;
}

/** Axis and row label of a period: a day, the Monday of a week, or a month. */
export function periodLabel(start: string, granularity: Granularity): string {
  if (granularity === "month") return fmt(start, { month: "short", year: "numeric" });
  return fmt(start, { month: "short", day: "numeric" });
}

/**
 * Axis labels. Up to two weeks of days read "Dec 7, 8, 9 … Dec 20" and months of one year "Jul",
 * "Aug" (design "Trainee Dashboard · States"); anything longer keeps the full label.
 */
export function axisLabels(starts: string[], granularity: Granularity): string[] {
  const last = starts.length - 1;
  const oneYear = starts[0]?.slice(0, 4) === starts[last]?.slice(0, 4);
  return starts.map((start, i) => {
    if (granularity === "month" && oneYear) return fmt(start, { month: "short" });
    if (granularity === "day" && starts.length <= 14 && i !== 0 && i !== last && !start.endsWith("-01")) {
      return fmt(start, { day: "numeric" });
    }
    return periodLabel(start, granularity);
  });
}

/** The span of the periods: "Dec 7 – Dec 20, 2026", or "Jul – Dec 2026 · December to date". */
export function spanLabel(periods: Pick<Period, "start" | "partial">[], granularity: Granularity): string {
  const first = periods[0];
  const last = periods[periods.length - 1];
  if (!first || !last) return "";
  if (granularity !== "month") return formatRangeLabel(first.start, last.start);
  const end = fmt(last.start, { month: "short", year: "numeric" });
  const sameYear = first.start.slice(0, 4) === last.start.slice(0, 4);
  const span = first === last ? end : `${fmt(first.start, sameYear ? { month: "short" } : { month: "short", year: "numeric" })} – ${end}`;
  return last.partial ? `${span} · ${fmt(last.start, { month: "long" })} to date` : span;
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

/** The shorter summary line of the mobile frames. */
export const shortSummaryLine = (s: { sessions: number }, from: string, to: string) =>
  `${formatRangeLabel(from, to)} · ${s.sessions} sessions`;

/** Summary line under the title (FR-014). */
export const summaryLine = (s: { sessions: number; completed: number; performed: number }, from: string, to: string) =>
  `${s.sessions} sessions · ${s.completed} of ${s.performed} sets completed · ${formatRangeLabel(from, to)}`;
