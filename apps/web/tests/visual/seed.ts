// Seeds the data drawn in the design frames through the API (feature 006, T005).
//
// The exercise catalogue does not have every exercise the frames show. The closest
// catalogue exercise stands in, listed in SUBSTITUTES. Texts that are cut off in the
// frames ("…") are completed with plausible words.
import { randomUUID as uuid } from "node:crypto";
import type { APIRequestContext, Browser, BrowserContext } from "playwright-core";

export const PASSWORD = "test-password-123";
export const MAIL = process.env.MAIL_URL ?? "http://mail:8025";
export const COACH = "coach@example.com";
export const TRAINEE = "trainee@example.com";

/** Drawn exercise → catalogue exercise used in its place. */
export const SUBSTITUTES: Record<string, string> = {
  "Chest Supported Smith Machine Row": "Smith Machine Bent Over Row",
  "Sagittal Keenan Flaps (Wrist Cuffed)": "Flat Bench Cable Flyes",
  "Frontal Hammer Strength Pulldown": "Close-Grip Front Lat Pulldown",
  "Carter Extensions (Hand Cuffed)": "Cable Rope Overhead Triceps Extension",
};

const catalogueName = (drawn: string) => SUBSTITUTES[drawn] ?? drawn;

export interface Session {
  email: string;
  context: BrowserContext;
  api: APIRequestContext;
}

export interface Json {
  [key: string]: unknown;
}

export async function call(s: Session, base: string, method: string, path: string, body?: unknown): Promise<{ status: number; body: unknown }> {
  const r = await s.api.fetch(`${base}/api${path}`, {
    method,
    data: body,
    headers: body === undefined ? {} : { "Content-Type": "application/json" },
  });
  const text = await r.text();
  return { status: r.status(), body: text ? JSON.parse(text) : null };
}

export async function ok(s: Session, base: string, method: string, path: string, body?: unknown) {
  const r = await call(s, base, method, path, body);
  if (r.status >= 300) throw new Error(`${method} ${path} → ${r.status}: ${JSON.stringify(r.body).slice(0, 800)}`);
  return r.body;
}

/** The newest link to `path` in the inbox, waiting up to 20 s for it. */
export async function mailedToken(to: string, path: string): Promise<string> {
  const until = Date.now() + 20_000;
  for (;;) {
    const search = (await (await fetch(`${MAIL}/api/v1/search?query=${encodeURIComponent(`to:${to}`)}`)).json()) as {
      messages: { ID: string }[];
    };
    for (const { ID } of search.messages ?? []) {
      const message = (await (await fetch(`${MAIL}/api/v1/message/${ID}`)).json()) as { Text: string };
      const found = message.Text.match(new RegExp(`${path}\\?token=([A-Za-z0-9_.-]+)`));
      if (found) return found[1]!;
    }
    if (Date.now() > until) throw new Error(`no ${path} email for ${to}`);
    await new Promise((r) => setTimeout(r, 500));
  }
}

/** Logs in, or registers and confirms through the inbox when there is no account yet. */
export async function account(s: Session, base: string, email: string, password = PASSWORD) {
  if ((await call(s, base, "POST", "/auth/login", { email, password })).status === 200) return;
  await ok(s, base, "POST", "/auth/register", { email, password });
  await ok(s, base, "POST", "/auth/confirm", { token: await mailedToken(email, "/confirm-email") });
}

export async function session(
  browser: Browser,
  base: string,
  email: string,
  viewport: [number, number] = [1440, 900],
  /** Feature 007: fix the browser clock and time zone so the drawn dates repeat (research R5, R12). */
  fixedClock?: string,
): Promise<Session> {
  const context = await browser.newContext({
    viewport: { width: viewport[0], height: viewport[1] },
    deviceScaleFactor: 2,
    baseURL: base,
    ...(fixedClock ? { timezoneId: "UTC" } : {}),
  });
  if (fixedClock) await context.clock.setFixedTime(fixedClock);
  const s: Session = { email, context, api: context.request };
  await account(s, base, email);
  return s;
}

export interface Seeded {
  /** "UL UFB", owned by the coach. */
  owned: string;
  /** "FB X3", owned by the coach. */
  fbOwned: string;
  /** The trainee's coached copy of "FB X3". */
  fbCoached: string;
}

type Status = "COMPLETED" | "ATTEMPTED" | "PENDING";

interface SetDraft {
  reps: number;
  kg: number;
  rpe: number;
  status?: Status;
  notes?: string;
  failureReason?: string;
  done?: { reps: number; kg: number; rpe: number };
}

const sets = (n: number, reps: number, kg: number, rpe: number, status?: Status): SetDraft[] =>
  Array.from({ length: n }, () => ({ reps, kg, rpe, status, done: status ? { reps, kg, rpe } : undefined }));

function block(title: string, exercises: [string, SetDraft[]][], ids: Map<string, string>, notes = "") {
  const c = { reps: uuid(), weight: uuid(), pct: uuid(), rpe: uuid() };
  return {
    title,
    notes,
    columns: [
      { clientId: c.reps, name: "Reps", type: "REPS", feedbackable: true },
      { clientId: c.weight, name: "Weight", type: "WEIGHT", feedbackable: true },
      { clientId: c.pct, name: "%1RM", type: "PERCENTAGE" },
      { clientId: c.rpe, name: "RPE", type: "RPE", feedbackable: true },
    ],
    exercises: exercises.map(([drawn, list]) => ({
      id: uuid(),
      exerciseId: ids.get(drawn)!,
      sets: list.map((s) => ({
        id: uuid(),
        values: {
          [c.reps]: { value: s.reps },
          [c.weight]: { value: s.kg, source: "manual" },
          [c.rpe]: { value: s.rpe },
        },
        ...(s.status ? { status: s.status } : {}),
        ...(s.notes ? { notes: s.notes } : {}),
        ...(s.failureReason ? { failureReason: s.failureReason } : {}),
        ...(s.done ? { performed: { [c.reps]: s.done.reps, [c.weight]: s.done.kg, [c.rpe]: s.done.rpe } } : {}),
      })),
    })),
  };
}

const ONE_REP_MAXES: [string, number][] = [
  ["Wide-Grip Barbell Bench Press", 144.2],
  ["Chest Supported Smith Machine Row", 126.9],
  ["Frontal Hammer Strength Pulldown", 80.6],
  ["Sagittal Keenan Flaps (Wrist Cuffed)", 55.2],
  ["Carter Extensions (Hand Cuffed)", 47.1],
  ["Side Lateral Raise", 29.7],
  ["One Arm Dumbbell Preacher Curl", 22.1],
];

/** "Coach notes (read only)" in the view frames. */
const COACH_NOTES = "Leave 1–2 reps in reserve on bench. Pause each rep on the chest. Wraps are fine if wrists hurt.";

function ulUfbWeek(ids: Map<string, string>, done: boolean) {
  const st = (s: Status) => (done ? s : undefined);
  const bench: SetDraft[] = [
    { reps: 7, kg: 100.06, rpe: 7, status: st("COMPLETED"), done: done ? { reps: 7, kg: 100.06, rpe: 7 } : undefined },
    {
      reps: 7, kg: 100.06, rpe: 7, status: st("COMPLETED"),
      done: done ? { reps: 7, kg: 100.06, rpe: 8 } : undefined,
      notes: done ? "Rep 4: bar hit the racks j-hooks mid way, caused a short pause" : undefined,
    },
    {
      reps: 7, kg: 100.06, rpe: 7, status: st("ATTEMPTED"),
      done: done ? { reps: 7, kg: 100.06, rpe: 8 } : undefined,
      notes: done ? "Used wrist wraps for extra support" : undefined,
      failureReason: done ? "Grip slipped on the last rep" : undefined,
    },
  ];
  return {
    days: [
      {
        type: "TRAINING",
        blocks: [
          block(
            "Upper Strength",
            [
              ["Wide-Grip Barbell Bench Press", bench],
              ["Chest Supported Smith Machine Row", sets(1, 7, 104.33, 10, st("COMPLETED"))],
              ["Sagittal Keenan Flaps (Wrist Cuffed)", sets(2, 16, 36.29, 10, st("COMPLETED"))],
              ["Frontal Hammer Strength Pulldown", sets(2, 6, 68.04, 10, st("COMPLETED"))],
            ],
            ids,
            done ? COACH_NOTES : "",
          ),
          block(
            "Limb Accessories",
            [
              ["Carter Extensions (Hand Cuffed)", sets(2, 12, 20, 9, st("COMPLETED"))],
              ["Side Lateral Raise", sets(2, 15, 10, 9, st("COMPLETED"))],
              ["One Arm Dumbbell Preacher Curl", sets(2, 12, 12.5, 9, st("COMPLETED"))],
            ],
            ids,
          ),
        ],
      },
    ],
  };
}

async function exerciseIds(s: Session, base: string): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  for (const [drawn] of ONE_REP_MAXES) {
    const name = catalogueName(drawn);
    const found = (await ok(s, base, "GET", `/exercises?query=${encodeURIComponent(name)}`)) as unknown as { id: string; name: string }[];
    const hit = found.find((e) => e.name === name);
    if (!hit) throw new Error(`exercise "${name}" is not in the catalogue`);
    ids.set(drawn, hit.id);
  }
  return ids;
}

async function create(s: Session, base: string, name: string, weeks: unknown[], oneRepMaxes: unknown[]) {
  const p = (await ok(s, base, "POST", "/programs", { name, unitSystem: "METRIC" })) as Json & { id: string; editVersion: number };
  await ok(s, base, "PUT", `/programs/${p.id}/content`, {
    baseVersion: p.editVersion,
    program: { ...p, oneRepMaxes, weeks },
  });
  return p.id;
}

/** Creates the coach's programs and the "FB X3" coached copy. Call `shareUlUfb` after the list is captured. */
export async function seed(coach: Session, base: string): Promise<Seeded> {
  const ids = await exerciseIds(coach, base);
  const oneRepMaxes = ONE_REP_MAXES.map(([drawn, value]) => ({ exerciseId: ids.get(drawn)!, value }));

  const fbOwned = await create(coach, base, "FB X3", [ulUfbWeek(ids, false)], oneRepMaxes);
  const share = (await ok(coach, base, "POST", `/programs/${fbOwned}/shares`, { email: TRAINEE, level: "TRAINEE" })) as Json;
  const fbCoached = share.coachedCopyId as string;
  if (!fbCoached) throw new Error("sharing FB X3 as trainee returned no coached copy");
  // Created last: the list is newest first, and the frame draws "UL UFB" at the top.
  const owned = await create(coach, base, "UL UFB", [ulUfbWeek(ids, true), ulUfbWeek(ids, false)], oneRepMaxes);
  return { owned, fbOwned, fbCoached };
}

/**
 * Shares "UL UFB" with the trainee as a coached copy (Program Trainee View Mode) and as view and
 * copy (Program View and Copy Mode). Done after the list frames, which show three rows.
 */
export async function shareUlUfb(coach: Session, trainee: Session, base: string, seeded: Seeded): Promise<{ coached: string }> {
  const s = (await ok(coach, base, "POST", `/programs/${seeded.owned}/shares`, { email: TRAINEE, level: "TRAINEE" })) as Json;
  await ok(coach, base, "POST", `/programs/${seeded.owned}/shares`, { email: TRAINEE, level: "VIEW_COPY" });
  const coached = s.coachedCopyId as string;
  await logAsTrainee(coach, trainee, base, seeded.owned, coached);
  return { coached };
}

interface ContentSet { id: string; status?: Status; failureReason?: string | null; notes?: string | null; performed?: Record<string, number> }
interface Content {
  version: number;
  weeks: { days: { blocks: { columns: { clientId: string }[]; exercises: { sets: ContentSet[] }[] }[] }[] }[];
}

/**
 * The coached copy starts with no feedback. The trainee frames draw week 1 logged, so the trainee
 * records the coach's week 1 feedback on the copy, set by set, through the feedback API. The failure
 * reason is left empty, as the trainee frames draw it.
 */
async function logAsTrainee(coach: Session, trainee: Session, base: string, owned: string, coached: string) {
  const from = (await ok(coach, base, "GET", `/programs/${owned}`)) as unknown as Content;
  let to = (await ok(trainee, base, "GET", `/programs/${coached}`)) as unknown as Content;
  const days = to.weeks[0]!.days;
  for (const [d, day] of days.entries()) {
    for (const [b, block] of day.blocks.entries()) {
      const source = from.weeks[0]!.days[d]!.blocks[b]!;
      const column = new Map(source.columns.map((c, i) => [c.clientId, block.columns[i]!.clientId]));
      for (const [e, exercise] of block.exercises.entries()) {
        for (const [i, set] of exercise.sets.entries()) {
          const was = source.exercises[e]!.sets[i]!;
          if (!was.status || was.status === "PENDING") continue;
          const performed = Object.fromEntries(Object.entries(was.performed ?? {}).map(([k, v]) => [column.get(k)!, v]));
          to = (await ok(trainee, base, "PATCH", `/programs/${coached}/sets/${set.id}/feedback`, {
            version: to.version,
            status: was.status,
            ...(was.notes ? { notes: was.notes } : {}),
            ...(Object.keys(performed).length ? { performed } : {}),
          })) as unknown as Content;
        }
      }
    }
  }
}
