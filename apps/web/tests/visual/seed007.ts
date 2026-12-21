// Seeds the data the 007 frames draw (feature 007, T004, research R12), through the API as seed.ts does.
//
// @trainee trains Barbell Bench Press over Sep 28 – Dec 20, 2026 (36 sessions, three a week on Monday,
// Wednesday and Friday) and the 12 weeks before it, so the "vs prior 12 weeks" changes have something to
// compare with. Sets are marked through the feedback API; `performedAt` is then backdated with one SQL
// update, because the API stamps "now" (research R12).
//
// Numbers the frames contradict each other on cannot all be reached; each is listed in accepted.007.json.
import { randomUUID as uuid } from "node:crypto";
import pg from "pg";
import { call, type Json, ok, PASSWORD, type Session, session } from "./seed";
import type { Browser } from "playwright-core";

export const COACH007 = "coach@example.com";
export const TRAINEE007 = "trainee@example.com";
export const ALEX = "alex@example.com";
export const SAM = "sam@example.com";
export const NO_TRAINEES = "solo@example.com";

/** The catalogue has no plain "Barbell Bench Press"; this is the closest (listed in accepted.007.json). */
const BENCH = "Barbell Bench Press - Medium Grip";

type Status = "COMPLETED" | "ATTEMPTED";
interface Planned {
  at: Date;
  status: Status;
  reps: number;
  kg: number;
  rpe: number;
}

/** RPE comes in steps of 0.5, so a mean such as 8.1 is a mix of 8 and 8.5 across the sets. */
function mixHalf(mean: number, i: number): number {
  const low = Math.floor(mean * 2) / 2;
  const frac = (mean - low) / 0.5;
  return Math.floor((i + 1) * frac) > Math.floor(i * frac) ? low + 0.5 : low;
}

const round25 = (x: number) => Math.round(x / 2.5) * 2.5;

/** One week of bench sets with `sets` sets in total (`attempted` of them Attempted) and about `tonnes` of volume. */
function week(monday: Date, sets: number, attempted: number, tonnes: number, top: [number, number], rpe: number): Planned[] {
  const [topKg, topReps] = top;
  const restKg = round25(topKg * 0.8);
  const restReps = Math.max(1, (tonnes * 1000 - topKg * topReps) / restKg);
  const perSet = restReps / (sets - 1);
  const out: Planned[] = [];
  let carry = 0;
  for (let i = 0; i < sets; i++) {
    const session = Math.min(2, Math.floor((i * 3) / sets));
    const day = new Date(monday);
    day.setUTCDate(day.getUTCDate() + session * 2); // Monday, Wednesday, Friday
    let reps = topReps;
    let kg = topKg;
    if (i > 0) {
      carry += perSet;
      reps = Math.max(1, Math.round(carry));
      carry -= reps;
      kg = restKg;
    }
    // The attempted sets are the last of the week's sets that are not the top set.
    const status: Status = i >= sets - attempted ? "ATTEMPTED" : "COMPLETED";
    out.push({ at: day, status, reps, kg, rpe: mixHalf(rpe, i) });
  }
  return out;
}

const utc = (iso: string) => new Date(`${iso}T00:00:00Z`);
const mondays = (from: string, n: number) =>
  Array.from({ length: n }, (_, i) => {
    const d = utc(from);
    d.setUTCDate(d.getUTCDate() + 7 * i);
    return d;
  });

/** The planned sets of @trainee, oldest first, in the order they are created. */
export function traineePlan(): Planned[] {
  // Drawn weeks Nov 16 – Dec 14 (table rows): sets, attempted, tonnes, top set, average RPE.
  const drawn: [number, number, number, [number, number], number][] = [
    [32, 2, 8.6, [90, 5], 6.3],
    [42, 4, 12.4, [97.5, 5], 7.6],
    [44, 3, 13.3, [102.5, 4], 7.9],
    [44, 2, 14.1, [105, 4], 8.7],
    [43, 3, 13.6, [102.5, 5], 8.1],
  ];
  const early: [number, number, number, [number, number], number][] = [
    [39, 4, 8.4, [90, 5], 7.45],
    [39, 4, 9.2, [90, 5], 7.45],
    [40, 4, 10.1, [92.5, 5], 7.45],
    [40, 4, 10.8, [95, 5], 7.45],
    [40, 4, 11.4, [95, 5], 7.45],
    [40, 3, 12.0, [97.5, 5], 7.45],
    [40, 3, 13.7, [100, 5], 7.45],
  ];
  const before: [number, number, number, [number, number], number][] = Array.from({ length: 12 }, (_, i) => [
    i < 4 ? 34 : 33,
    i < 9 ? 4 : 3,
    10.23,
    [85, 5],
    7.4,
  ]);
  const plan: Planned[] = [];
  const add = (from: string, rows: typeof drawn) =>
    mondays(from, rows.length).forEach((m, i) => plan.push(...week(m, ...rows[i]!)));
  add("2026-07-06", before);
  add("2026-09-28", early);
  add("2026-11-16", drawn);
  return plan;
}

/** Session times: the last three the contract names, the rest 18:00 UTC. */
export function atTime(plan: Planned[]): Date[] {
  const perDay = new Map<string, number>();
  return plan.map((set) => {
    const key = set.at.toISOString().slice(0, 10);
    const n = perDay.get(key) ?? 0;
    perDay.set(key, n + 1);
    const at = new Date(set.at);
    const [h, m] = key === "2026-12-18" ? [18, 12] : key === "2026-12-17" ? [7, 40] : [18, 0];
    // Two minutes apart inside a session; Dec 18 must end exactly at 18:12, so it counts back.
    at.setUTCHours(h, m + (key === "2026-12-18" ? 0 : n), 0, 0);
    return at;
  });
}

const column = (type: string, columns: { clientId: string; type: string }[]) => columns.find((c) => c.type === type)!.clientId;

interface Content {
  version: number;
  editVersion: number;
  weeks: { days: { blocks: { columns: { clientId: string; type: string }[]; exercises: { sets: { id: string }[] }[] }[] }[] }[];
}

async function exerciseId(s: Session, base: string, name: string) {
  const found = (await ok(s, base, "GET", `/exercises?query=${encodeURIComponent(name)}`)) as unknown as { id: string; name: string }[];
  const hit = found.find((e) => e.name === name);
  if (!hit) throw new Error(`exercise "${name}" is not in the catalogue`);
  return hit.id;
}

/** A coach's program of days, each with one block of bench sets (1 per entry of `perDay`). */
async function createProgram(coach: Session, base: string, name: string, bench: string, perDay: number[]) {
  const p = (await ok(coach, base, "POST", "/programs", { name, unitSystem: "METRIC" })) as Json & { id: string; editVersion: number };
  const day = (n: number) => {
    const cols = { reps: uuid(), weight: uuid(), rpe: uuid() };
    return {
    type: "TRAINING",
    blocks: [
      {
        title: "Bench",
        notes: "",
        columns: [
          { clientId: cols.reps, name: "Reps", type: "REPS", feedbackable: true },
          { clientId: cols.weight, name: "Weight", type: "WEIGHT", feedbackable: true },
          { clientId: cols.rpe, name: "RPE", type: "RPE", feedbackable: true },
        ],
        exercises: [
          {
            id: uuid(),
            exerciseId: bench,
            sets: Array.from({ length: n }, (_, i) => ({
              id: uuid(),
              values: { [cols.reps]: { value: 5 }, [cols.weight]: { value: 100, source: "manual" }, [cols.rpe]: { value: i % 5 === 0 ? 7 : 7.5 } },
            })),
          },
        ],
      },
    ],
  };
  };
  // At most 31 days per week.
  const days = perDay.map(day);
  const weeks: unknown[] = [];
  for (let i = 0; i < days.length; i += 30) weeks.push({ days: days.slice(i, i + 30) });
  await ok(coach, base, "PUT", `/programs/${p.id}/content`, {
    baseVersion: p.editVersion,
    program: { ...p, oneRepMaxes: [], weeks },
  });
  return p.id;
}

/** Gives a trainee's coached copy its feedback, set by set, in order. Returns the set ids in that order. */
async function perform(trainee: Session, base: string, copy: string, sets: Planned[]): Promise<string[]> {
  let content = (await ok(trainee, base, "GET", `/programs/${copy}`)) as unknown as Content;
  const ids: string[] = [];
  // Every day has its own block and so its own column ids.
  const slots = content.weeks.flatMap((w) =>
    w.days.flatMap((d) => d.blocks.flatMap((b) => b.exercises.flatMap((e) => e.sets.map((set) => ({ id: set.id, cols: b.columns }))))),
  );
  for (const [i, set] of sets.entries()) {
    const target = slots[i]!;
    const [reps, weight, rpe] = [column("REPS", target.cols), column("WEIGHT", target.cols), column("RPE", target.cols)];
    content = (await ok(trainee, base, "PATCH", `/programs/${copy}/sets/${target.id}/feedback`, {
      version: content.version,
      status: set.status,
      performed: { [reps]: set.reps, [weight]: set.kg, [rpe]: set.rpe },
    })) as unknown as Content;
    ids.push(target.id);
  }
  return ids;
}

/** Splits `n` sets over `days` programs days as evenly as possible. */
const split = (n: number, days: number) => Array.from({ length: days }, (_, i) => Math.floor((n + i) / days));

export interface Seed007 {
  trainees: Record<string, string>;
}

/** Creates everything the 007 frames draw. `databaseUrl` is the API's database, for the backdating. */
export async function seed007(browser: Browser, base: string, databaseUrl: string): Promise<Seed007> {
  const coach = await session(browser, base, COACH007);
  const people = { trainee: await session(browser, base, TRAINEE007), alex: await session(browser, base, ALEX), sam: await session(browser, base, SAM) };
  const bench = await exerciseId(coach, base, BENCH);

  const dated: [string, Date][] = [];
  const run = async (who: Session, program: string, plan: Planned[], times: Date[]) => {
    const owned = await createProgram(coach, base, program, bench, split(plan.length, Math.ceil(plan.length / 14)));
    const share = (await ok(coach, base, "POST", `/programs/${owned}/shares`, { email: who.email, level: "TRAINEE" })) as Json;
    const ids = await perform(who, base, share.coachedCopyId as string, plan);
    ids.forEach((id, i) => dated.push([id, times[i]!]));
  };

  const plan = traineePlan();
  await run(people.trainee, "FB X3", plan, atTime(plan));

  // @alex: 75% done over the last 28 days (6 completed, 2 attempted), last session Dec 17 at 07:40.
  const alex: Planned[] = Array.from({ length: 8 }, (_, i) => ({
    at: utc(i < 4 ? "2026-12-15" : "2026-12-17"),
    status: i === 3 || i === 7 ? "ATTEMPTED" : "COMPLETED",
    reps: 5,
    kg: 80,
    rpe: 8,
  }));
  const alexTimes = alex.map((s, i) => {
    const t = new Date(s.at);
    t.setUTCHours(s.at.toISOString().startsWith("2026-12-17") ? 7 : 12, s.at.toISOString().startsWith("2026-12-17") ? 40 - (7 - (i - 4)) : i, 0, 0);
    return t;
  });
  alexTimes[7] = new Date("2026-12-17T07:40:00Z");
  await run(people.alex, "UL UFB", alex, alexTimes);

  // @sam: inactive, last session Dec 4 at 21:15.
  const sam: Planned[] = Array.from({ length: 4 }, () => ({ at: utc("2026-12-04"), status: "COMPLETED", reps: 5, kg: 70, rpe: 7 }));
  const samTimes = sam.map((_, i) => new Date(`2026-12-04T21:${12 + i}:00Z`));
  await run(people.sam, "FB X3 sam", sam, samTimes);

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
  await session(browser, base, NO_TRAINEES);
  void call;
  void PASSWORD;
  return { trainees: { trainee: TRAINEE007, alex: ALEX, sam: SAM } };
}
