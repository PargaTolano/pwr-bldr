import { type Granularity, progressQuery } from "@pwr-bldr/shared";

export const RANGES = ["4W", "12W", "6M", "1Y", "All"] as const;
export type Range = (typeof RANGES)[number];

export const DEFAULT_RANGE: Range = "12W";
export const DEFAULT_GRANULARITY: Granularity = "week";

const pad = (n: number) => String(n).padStart(2, "0");
export const formatDate = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;

/** Today's date in the browser's local time zone as YYYY-MM-DD (research R5). */
export const localToday = (): string => formatDate(new Date());

const parse = (value: string) => {
  const [y, m, d] = value.split("-").map(Number) as [number, number, number];
  return new Date(y, m - 1, d);
};

/** From and To for a quick range, ending today. "All" has no From. */
export function resolveRange(range: Range, today: string): { from: string | null; to: string } {
  const end = parse(today);
  const start = new Date(end);
  switch (range) {
    case "4W":
      start.setDate(start.getDate() - 27);
      break;
    case "12W":
      start.setDate(start.getDate() - 83);
      break;
    case "6M":
      start.setMonth(start.getMonth() - 6);
      start.setDate(start.getDate() + 1);
      break;
    case "1Y":
      start.setFullYear(start.getFullYear() - 1);
      start.setDate(start.getDate() + 1);
      break;
    case "All":
      return { from: null, to: today };
  }
  return { from: formatDate(start), to: today };
}

export interface DashboardState {
  exercise: string | null;
  granularity: Granularity;
  range: Range | null;
  from: string;
  to: string;
}

const isGranularity = (value: string | null): value is Granularity =>
  value === "day" || value === "week" || value === "month";
const isRange = (value: string | null): value is Range => RANGES.includes(value as Range);

/** Reads the filters from the query string (`exercise`, `by`, `from`, `to`, `range`). */
export function readState(params: URLSearchParams, today: string): DashboardState {
  const by = params.get("by");
  const rangeParam = params.get("range");
  const from = params.get("from");
  const to = params.get("to");
  const explicit = from !== null || to !== null;
  const range = isRange(rangeParam) ? rangeParam : explicit ? null : DEFAULT_RANGE;
  const resolved = range ? resolveRange(range, today) : null;
  return {
    exercise: params.get("exercise"),
    granularity: isGranularity(by) ? by : DEFAULT_GRANULARITY,
    range,
    from: from ?? resolved?.from ?? "",
    to: to ?? resolved?.to ?? today,
  };
}

/** Writes the filters back, leaving out what equals the default. */
export function writeState(state: DashboardState): URLSearchParams {
  const params = new URLSearchParams();
  if (state.exercise) params.set("exercise", state.exercise);
  if (state.granularity !== DEFAULT_GRANULARITY) params.set("by", state.granularity);
  if (state.range) {
    if (state.range !== DEFAULT_RANGE) params.set("range", state.range);
  } else {
    params.set("from", state.from);
    params.set("to", state.to);
  }
  return params;
}

const PLACEHOLDER_EXERCISE = "00000000-0000-4000-8000-000000000000";

/**
 * Checks a window with the same shared schema the API uses, so the browser and the API apply the
 * same rules: "From must be before To" and at most 10 years. Returns the From error, if any.
 */
export function windowError(from: string, to: string, all: boolean, timeZone: string): string | null {
  const result = progressQuery.safeParse({
    exerciseId: PLACEHOLDER_EXERCISE,
    granularity: "week",
    from: all ? undefined : from,
    to,
    all: all ? "true" : undefined,
    timeZone,
  });
  if (result.success) return null;
  const issue = result.error.issues.find((i) => i.path[0] === "from" || i.path[0] === "to");
  return issue?.message ?? "Choose a valid window.";
}
