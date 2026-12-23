// Seeds the data the 007 frames draw (feature 007, T004, T097, research R12), through the API as
// seed.ts does.
//
// @trainee trains Barbell Bench Press over Sep 28 – Dec 20, 2026 (36 sessions, three a week on Monday,
// Wednesday and Friday) and the 12 weeks before it, so the "vs prior 12 weeks" changes have something to
// compare with. The coach records the performed sets on the coached copy in one save (R-03);
// `performedAt` is then backdated with one SQL update, because the API stamps "now" (research R12).
//
// The weekly numbers below are read from the design's charts and table. The frames contradict each
// other on some; each number that cannot be reached is listed on its own in accepted.007.json.
import { randomUUID as uuid } from "node:crypto";
import pg from "pg";
import type { Browser } from "playwright-core";
import { type Json, ok, type Session, session } from "./seed";

export const COACH007 = "coach@example.com";
export const TRAINEE007 = "trainee@example.com";
export const ALEX = "alex@example.com";
export const SAM = "sam@example.com";

/** Not in the catalogue, so the coach adds it as a custom exercise. */
const BENCH = "Barbell Bench Press";
/** Two attempted sets of another exercise make the list's "92% done" (161 of 175 sets in 28 days). */
const SQUAT = "Barbell Squat";

type Status = "COMPLETED" | "ATTEMPTED";
type Lift = [kg: number, reps: number];
interface Planned {
  at: Date;
  exercise: string;
  status: Status;
  reps: number;
  kg: number;
  rpe: number;
  /** The RPE the coach asked for. */
  plan: number;
}

interface Week {
  completed: number;
  attempted: number;
  tonnes: number;
  /** The heaviest set, and the set with the best estimated 1RM when that is another one. */
  top: Lift;
  best?: Lift;
  rpe: number;
  plan: number;
}

/**
 * `n` RPE values in steps of 0.5 whose mean is `mean` or up to 0.05 beside it (`shift`), so it
 * still reads as `mean` at one decimal.
 */
function rpes(mean: number, n: number, shift: number): number[] {
  const half = Math.ceil((mean + shift) * n * 2);
  const low = Math.floor(half / n);
  return Array.from({ length: n }, (_, i) => (low + (i < half - low * n ? 1 : 0)) / 2);
}

/** One week of bench sets: the top set, the best set, then equal sets that make up the volume. */
function week(monday: Date, w: Week): Planned[] {
  const n = w.completed + w.attempted;
  const heavy = [w.top, ...(w.best ? [w.best] : [])];
  const lifted = heavy.reduce((sum, [kg, reps]) => sum + kg * reps, 0);
  const rest: Lift = [Math.round((w.tonnes * 1000 - lifted) / (n - heavy.length) / 0.04) / 100, 4];
  // The design's own means are not weighted by sets: taking each week's plan at the low end of what
  // reads as the drawn number brings the window's mean to the drawn 7.4.
  const [rpe, plan] = [rpes(w.rpe, n, -0.03), rpes(w.plan, n, -0.0499)];
  return Array.from({ length: n }, (_, i) => {
    const at = new Date(monday);
    at.setUTCDate(at.getUTCDate() + Math.min(2, Math.floor((i * 3) / n)) * 2); // Monday, Wednesday, Friday
    const [kg, reps] = heavy[i] ?? rest;
    // The attempted sets are the week's last ones, never the top or best set.
    return { at, exercise: BENCH, status: i >= w.completed ? "ATTEMPTED" : "COMPLETED", reps, kg, rpe: rpe[i]!, plan: plan[i]! };
  });
}

const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);
const mondays = (from: string, n: number) =>
  Array.from({ length: n }, (_, i) => {
    const d = utc(from);
    d.setUTCDate(d.getUTCDate() + 7 * i);
    return d;
  });

/** Sep 28 – Dec 14 as the charts draw them. Table rows (top sets) are drawn from Nov 16 on. */
const DRAWN: Week[] = [
  { completed: 34, attempted: 5, tonnes: 9.8, top: [85.5, 7], rpe: 7.4, plan: 7 }, // 104.0 kg
  { completed: 36, attempted: 4, tonnes: 10.6, top: [82.5, 9], rpe: 7.6, plan: 7.5 }, // 105.5
  { completed: 38, attempted: 3, tonnes: 11.4, top: [88, 7], rpe: 8.3, plan: 8 }, // 107.0
  { completed: 28, attempted: 3, tonnes: 7.9, top: [88, 7], rpe: 6.2, plan: 6 }, // 107.0
  { completed: 37, attempted: 5, tonnes: 11.1, top: [87, 8], rpe: 7.1, plan: 7 }, // 108.5
  { completed: 39, attempted: 3, tonnes: 12.0, top: [90.5, 7], rpe: 7.4, plan: 7.5 }, // 110.0
  { completed: 40, attempted: 3, tonnes: 12.8, top: [96.5, 5], rpe: 8.4, plan: 8 }, // 111.5
  { completed: 30, attempted: 2, tonnes: 8.6, top: [90, 5], best: [89, 8], rpe: 6.3, plan: 6 }, // 111.0
  { completed: 38, attempted: 4, tonnes: 12.4, top: [97.5, 5], best: [95.3, 6], rpe: 7.6, plan: 7.5 }, // 113.0
  // The drawn top sets of these two weeks are worth more than the drawn 115.0 and 116.5 kg.
  { completed: 41, attempted: 3, tonnes: 13.3, top: [102.5, 4], rpe: 7.9, plan: 8 }, // 115.2
  { completed: 42, attempted: 2, tonnes: 14.1, top: [105, 4], rpe: 8.7, plan: 8.5 }, // 118.0
  { completed: 40, attempted: 3, tonnes: 13.6, top: [102.5, 5], rpe: 8.1, plan: 8 }, // 118.4
];

/** The 12 weeks before: 122.7 t and 88.6% completed, for "+12.1%" and "+3 pts". */
const BEFORE: Week[] = Array.from({ length: 12 }, (_, i) => ({
  completed: i < 9 ? 29 : 30,
  attempted: i < 9 ? 4 : 3,
  tonnes: 122.7 / 12,
  top: [85, 5],
  rpe: 7.5,
  plan: 7.5,
}));

/** The planned sets of @trainee, oldest first, in the order they are created. */
export function traineePlan(): Planned[] {
  const add = (from: string, rows: Week[]) => mondays(from, rows.length).flatMap((m, i) => week(m, rows[i]!));
  const squat: Planned = { at: utc("2026-12-14"), exercise: SQUAT, status: "ATTEMPTED", reps: 5, kg: 120, rpe: 8, plan: 8 };
  return [...add("2026-07-06", BEFORE), ...add("2026-09-28", DRAWN), squat, { ...squat }];
}

/** Session times: 18:00 UTC, and 18:12 for the last one, as drawn. */
export function atTime(plan: Planned[]): Date[] {
  const perDay = new Map<string, number>();
  return plan.map((set) => {
    const key = set.at.toISOString().slice(0, 10);
    const n = perDay.get(key) ?? 0;
    perDay.set(key, n + 1);
    const at = new Date(set.at);
    const [h, m] = key === "2026-12-18" ? [18, 12] : [18, 0];
    // A minute apart inside a session; the last one is a single moment, so it ends exactly at 18:12.
    at.setUTCHours(h, m + (key === "2026-12-18" ? 0 : n), 0, 0);
    return at;
  });
}

interface ContentSet {
  id: string;
  status?: string;
  performed?: Record<string, number>;
}
interface Content {
  version: number;
  editVersion: number;
  weeks: { days: { blocks: { columns: { clientId: string; type: string }[]; exercises: { sets: ContentSet[] }[] }[] }[] }[];
}

async function exerciseId(s: Session, base: string, name: string) {
  const found = (await ok(s, base, "GET", `/exercises?query=${encodeURIComponent(name)}`)) as unknown as { id: string; name: string }[];
  const hit = found.find((e) => e.name === name);
  if (!hit) throw new Error(`exercise "${name}" is not in the catalogue`);
  return hit.id;
}

async function customExercise(s: Session, base: string, name: string) {
  const r = await s.api.post(`${base}/api/exercises`, {
    headers: { "X-Requested-With": "pwr-bldr" },
    multipart: { data: JSON.stringify({ name, equipment: "barbell", primaryMuscles: ["chest"] }) },
  });
  if (!r.ok()) throw new Error(`POST /exercises → ${r.status()}: ${await r.text()}`);
  return ((await r.json()) as { id: string }).id;
}

/** Program days of at most 14 sets, each of one exercise. */
function programDays(plan: Planned[]): Planned[][] {
  const days: Planned[][] = [];
  for (const set of plan) {
    const day = days.at(-1);
    if (day && day.length < 14 && day[0]!.exercise === set.exercise) day.push(set);
    else days.push([set]);
  }
  return days;
}

/** A coach's program that prescribes `plan`: one block of one exercise per day. */
async function createProgram(coach: Session, base: string, name: string, ids: Record<string, string>, plan: Planned[]) {
  // Two programs are drawn with the same name. The API refuses a second new program of the same name
  // (their first history entries get the same hash), so each is named in its first save.
  const p = (await ok(coach, base, "POST", "/programs", { name: `${name} ${uuid()}`, unitSystem: "METRIC" })) as Json & { id: string; editVersion: number };
  const days = programDays(plan).map((sets) => {
    const cols = { reps: uuid(), weight: uuid(), rpe: uuid() };
    return {
      type: "TRAINING",
      blocks: [
        {
          title: "Strength",
          notes: "",
          columns: [
            { clientId: cols.reps, name: "Reps", type: "REPS", feedbackable: true },
            { clientId: cols.weight, name: "Weight", type: "WEIGHT", feedbackable: true },
            { clientId: cols.rpe, name: "RPE", type: "RPE", feedbackable: true },
          ],
          exercises: [
            {
              id: uuid(),
              exerciseId: ids[sets[0]!.exercise]!,
              sets: sets.map((set) => ({
                id: uuid(),
                values: {
                  [cols.reps]: { value: set.reps },
                  [cols.weight]: { value: set.kg, source: "manual" },
                  [cols.rpe]: { value: set.plan },
                },
              })),
            },
          ],
        },
      ],
    };
  });
  // At most 31 days per week.
  const weeks: unknown[] = [];
  for (let i = 0; i < days.length; i += 30) weeks.push({ days: days.slice(i, i + 30) });
  await ok(coach, base, "PUT", `/programs/${p.id}/content`, {
    baseVersion: p.editVersion,
    program: { ...p, name, oneRepMaxes: [], weeks },
  });
  return p.id;
}

/** Records the performed sets on a coached copy in one save. Returns the set ids in the order of `plan`. */
async function perform(coach: Session, base: string, copy: string, plan: Planned[]): Promise<string[]> {
  const content = (await ok(coach, base, "GET", `/programs/${copy}`)) as unknown as Content;
  const feedbackChanges: string[] = [];
  const ids: string[] = [];
  for (const block of content.weeks.flatMap((w) => w.days.flatMap((d) => d.blocks))) {
    const column = (type: string) => block.columns.find((c) => c.type === type)!.clientId;
    for (const set of block.exercises.flatMap((e) => e.sets)) {
      const done = plan[ids.length]!;
      set.status = done.status;
      set.performed = { [column("REPS")]: done.reps, [column("WEIGHT")]: done.kg, [column("RPE")]: done.rpe };
      feedbackChanges.push(`${set.id}:status`, ...Object.keys(set.performed).map((id) => `${set.id}:performed.${id}`));
      ids.push(set.id);
    }
  }
  await ok(coach, base, "PUT", `/programs/${copy}/content`, {
    baseVersion: content.editVersion,
    version: content.version,
    feedbackChanges,
    program: content,
  });
  return ids;
}

/** Creates everything the 007 frames draw. `databaseUrl` is the API's database, for the backdating. */
export async function seed007(browser: Browser, base: string, databaseUrl: string): Promise<void> {
  const coach = await session(browser, base, COACH007);
  for (const email of [TRAINEE007, ALEX, SAM]) await session(browser, base, email);
  const ids = { [BENCH]: await customExercise(coach, base, BENCH), [SQUAT]: await exerciseId(coach, base, SQUAT) };

  const dated: [string, Date][] = [];
  const run = async (email: string, program: string, plan: Planned[], times: Date[]) => {
    const owned = await createProgram(coach, base, program, ids, plan);
    const share = (await ok(coach, base, "POST", `/programs/${owned}/shares`, { email, level: "TRAINEE" })) as Json;
    const sets = await perform(coach, base, share.coachedCopyId as string, plan);
    sets.forEach((id, i) => dated.push([id, times[i]!]));
  };

  const plan = traineePlan();
  await run(TRAINEE007, "FB X3", plan, atTime(plan));

  // @alex: 75% done over the last 28 days (6 completed, 2 attempted), last session Dec 17 at 07:40.
  const alexTimes = Array.from({ length: 8 }, (_, i) => new Date(i < 4 ? `2026-12-15T12:0${i}:00Z` : `2026-12-17T07:${33 + i}:00Z`));
  const alex = alexTimes.map((at, i): Planned => ({ at, exercise: BENCH, status: i % 4 === 3 ? "ATTEMPTED" : "COMPLETED", reps: 5, kg: 80, rpe: 8, plan: 7.5 }));
  await run(ALEX, "UL UFB", alex, alexTimes);

  // @sam: inactive, last session Dec 4 at 21:15.
  const samTimes = Array.from({ length: 4 }, (_, i) => new Date(`2026-12-04T21:${12 + i}:00Z`));
  const sam = samTimes.map((at): Planned => ({ at, exercise: BENCH, status: "COMPLETED", reps: 5, kg: 70, rpe: 7, plan: 7 }));
  await run(SAM, "FB X3", sam, samTimes);

  // The API stamps "now"; set the drawn dates in one statement (research R12).
  const client = new pg.Client({ connectionString: databaseUrl });
  await client.connect();
  try {
    await client.query(
      'UPDATE "ExerciseSet" AS s SET "performedAt" = v.at FROM (SELECT unnest($1::uuid[]) AS id, unnest($2::timestamptz[]) AS at) AS v WHERE s.id = v.id',
      [dated.map(([id]) => id), dated.map(([, at]) => at.toISOString())],
    );
  } finally {
    await client.end();
  }
}
