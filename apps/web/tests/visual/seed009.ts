// Seeds the data the 009 frames draw (feature 009, T003): people, programs, tags and coaching through
// the API, as seed.ts does; the drawn copies, ratings and total of public programs with SQL, because
// they stand for thousands of accounts.
//
// Three steps: `seedHub` makes exactly the 214 public programs the Hub frames count; `seedProfile` adds
// the coach's name, trainees and reviews; `seedPrograms` adds the programs of the header frames, and
// the coaching requests. run.ts measures the Hub and the profile in between.
import { randomUUID as uuid } from "node:crypto";
import pg from "pg";
import type { Browser } from "playwright-core";
import { call, type Json, ok, type Session, session } from "./seed";

export const CLOCK = "2026-12-20T12:00:00";

/** Who signs in during the check. */
export const PEOPLE = {
  coach: "coach@example.com",
  /** Sees public programs and has rated none. */
  visitor: "visitor@example.com",
  /** Has given the public UL UFB programs 4 stars. */
  rater: "rater@example.com",
  /** Has a view-and-copy share of a private program. */
  viewer: "viewer@example.com",
  /** Is coached. */
  trainee: "trainee@example.com",
  /** Was coached; owns the program now and has not dismissed the notice. */
  former: "former@example.com",
} as const;
export type Who = keyof typeof PEOPLE;

export interface Seeded009 {
  /** Private, three tags, never copied: the editor frames. */
  draft: string;
  /** Private, no tags: the owner's state frame and the tag field states. */
  bare: string;
  /** Public with three tags, 38 ratings and 1,284 copies. */
  published: string;
  /** Public without tags, 38 ratings and 1,284 copies (the drawn visitor headers have no tags). */
  plain: string;
  /** Private, shared "view and copy" with the viewer. */
  shared: string;
  /** The trainee's coached copy. */
  coached: string;
  /** The former trainee's program. */
  ended: string;
}

interface Card {
  name: string;
  by: string;
  description: string;
  tags: string[];
  weeks: number;
  days: number;
  copies: number;
  /** How many raters give 5 and how many 4: the mean reads as the drawn average. */
  ratings: [fives: number, fours: number];
}

const card = (
  name: string, by: string, description: string, tags: string[], weeks: number, days: number, copies: number, ratings: [number, number],
): Card => ({ name, by, description, tags, weeks, days, copies, ratings });

/** The cards drawn in the Hub frames. The averages are 4.8, 4.7, 4.6, 4.9, 4.9, 4.4, 4.5, 4.7, 4.8, 4.5 and 4.3 (the last one is on the profile only). */
export const CARDS: Card[] = [
  card("FB X3 Strength", "coach", "Full-body 3×/week strength block with linear progression on the main lifts.", ["Strength", "Full body", "Linear"], 12, 3, 1284, [8, 2]),
  card("5-Day Powerbuilding", "liftlab", "Heavy top sets first, then volume work for size.", ["Powerbuilding", "Upper/lower", "Hypertrophy"], 10, 5, 1102, [7, 3]),
  card("UL UFB Hypertrophy", "coach", "Upper/lower plus full-body split for intermediate lifters chasing size.", ["Hypertrophy", "Upper/lower", "Intermediate"], 8, 4, 862, [6, 4]),
  card("First Pull-Up", "morgan", "From dead hangs to your first strict rep, no gym needed.", ["Beginner", "Bodyweight"], 8, 3, 731, [9, 1]),
  card("Meet Peak 9", "coach", "Nine-week peaking block ending in a mock meet day with attempt selection.", ["Powerlifting", "Peaking"], 9, 4, 517, [9, 1]),
  card("Engine Builder", "sam", "Intervals and tempo runs that sit next to your lifting days.", ["Conditioning", "Cardio", "Endurance"], 6, 4, 448, [4, 6]),
  card("Bench Specialization", "coach", "High-frequency bench with paused and pin variations; squat and deadlift on maintenance.", ["Strength", "Bench", "Paused", "Pin press"], 6, 4, 341, [5, 5]),
  card("Novice LP", "coach", "Simple linear progression for your first three months under the bar.", ["Beginner", "Full body"], 12, 3, 290, [7, 3]),
  card("Arms & Delts Volume", "alex", "Extra upper-body work for lifters who already have a base.", ["Hypertrophy", "Upper/lower", "Arms"], 6, 4, 264, [8, 2]),
  card("4-Day Size Block", "liftlab", "Two upper and two lower days, adding a set each week.", ["Hypertrophy", "Upper/lower"], 8, 4, 187, [5, 5]),
  card("Deload & Rebuild", "coach", "Low-fatigue return to training after a break or minor injury.", ["Recovery"], 4, 3, 118, [3, 7]),
];

export const TOTAL_PUBLIC = 214;
/** Extra tagged programs, so that "pow" suggests the drawn three tags in the drawn order. */
const FILLER_TAGS: [tag: string, programs: number][] = [["Powerlifting", 3], ["Powerbuilding", 2], ["Power endurance", 1]];

const DATABASE = (url: string) => new pg.Client({ connectionString: url });

async function sql<T>(databaseUrl: string, run: (db: pg.Client) => Promise<T>): Promise<T> {
  const db = DATABASE(databaseUrl);
  await db.connect();
  try {
    return await run(db);
  } finally {
    await db.end();
  }
}

/** Accounts that only exist to have copied and rated. */
const CROWD = 60;
const crowdUsers = (db: pg.Client) =>
  db.query(
    `INSERT INTO "User" (id, email, handle, "updatedAt")
     SELECT gen_random_uuid(), 'crowd' || n || '@crowd.test', 'crowd' || n, now() FROM generate_series(1, $1::int) n
     ON CONFLICT (email) DO NOTHING`,
    [CROWD],
  );

/** `copies` copies of a program, made by others. They are deleted programs, which still count (FR-020). */
const addCopies = (db: pg.Client, programId: string, copies: number) =>
  db.query(
    `INSERT INTO "Program" (id, "ownerId", name, "unitSystem", "copiedFromId", "copiedByOther", "deletedAt")
     SELECT gen_random_uuid(), (SELECT id FROM "User" WHERE email = 'crowd1@crowd.test'), 'Copy', 'METRIC', $1, true, now()
     FROM generate_series(1, $2::int)`,
    [programId, copies],
  );

/** `fives` ratings of 5 and `fours` of 4, by accounts not in `taken`. */
const addRatings = (db: pg.Client, programId: string, fives: number, fours: number) =>
  db.query(
    `INSERT INTO "ProgramRating" ("programId", "userId", stars, "updatedAt")
     SELECT $1, id, CASE WHEN row_number() OVER (ORDER BY email) <= $2::int THEN 5 ELSE 4 END, now()
     FROM "User" WHERE email LIKE '%@crowd.test' ORDER BY email LIMIT $3::int`,
    [programId, fives, fives + fours],
  );

async function exerciseId(s: Session, base: string, name: string) {
  const found = (await ok(s, base, "GET", `/exercises?query=${encodeURIComponent(name)}`)) as unknown as { id: string; name: string }[];
  const hit = found.find((e) => e.name === name);
  if (!hit) throw new Error(`exercise "${name}" is not in the catalogue`);
  return hit.id;
}

interface Draft {
  name: string;
  description?: string;
  tags?: string[];
  weeks?: number;
  days?: number;
  visibility?: "PUBLIC";
  /** One block with a lift and its 1RM in the first day. */
  lift?: string;
}

/** A new program with its plan, description, tags and visibility. Fails when the app does not keep them. */
async function program(s: Session, base: string, d: Draft): Promise<string> {
  // The API refuses a second new program of the same name, so the name is given in the first save.
  const p = (await ok(s, base, "POST", "/programs", { name: `${d.name} ${uuid()}`, unitSystem: "METRIC" })) as Json & { id: string; editVersion: number };
  const cols = { reps: uuid(), weight: uuid() };
  const block = d.lift && {
    title: "Strength",
    notes: "",
    columns: [
      { clientId: cols.reps, name: "Reps", type: "REPS", feedbackable: true },
      { clientId: cols.weight, name: "Weight", type: "WEIGHT", feedbackable: true },
    ],
    exercises: [{ id: uuid(), exerciseId: d.lift, sets: [{ id: uuid(), values: { [cols.reps]: { value: 5 }, [cols.weight]: { value: 100, source: "manual" } } }] }],
  };
  const weeks = Array.from({ length: d.weeks ?? 1 }, (_, w) => ({
    days: Array.from({ length: d.days ?? 1 }, (_, i) => ({ type: "TRAINING", blocks: block && w === 0 && i === 0 ? [block] : [] })),
  }));
  await ok(s, base, "PUT", `/programs/${p.id}/content`, {
    baseVersion: p.editVersion,
    ...(d.visibility ? { visibility: d.visibility } : {}),
    program: {
      ...p,
      name: d.name,
      description: d.description ?? "",
      tags: d.tags ?? [],
      oneRepMaxes: d.lift ? [{ exerciseId: d.lift, value: 140 }] : [],
      weeks,
    },
  });
  const saved = (await ok(s, base, "GET", `/programs/${p.id}`)) as Json & { visibility?: string };
  if (d.visibility && saved.visibility !== d.visibility) throw new Error(`"${d.name}" was not made public`);
  return p.id;
}

async function sessions(browser: Browser, base: string, emails: string[]) {
  const out: Record<string, Session> = {};
  for (const email of emails) out[email.split("@")[0]!] = await session(browser, base, email, [1440, 900], CLOCK);
  return out;
}

/** The 214 public programs of the Hub frames. */
export async function seedHub(browser: Browser, base: string, databaseUrl: string): Promise<void> {
  const authors = await sessions(browser, base, [...new Set(CARDS.map((c) => c.by)), "morgan"].map((h) => `${h}@example.com`));
  const ids: string[] = [];
  for (const c of CARDS) {
    ids.push(await program(authors[c.by]!, base, { name: c.name, description: c.description, tags: c.tags, weeks: c.weeks, days: c.days, visibility: "PUBLIC" }));
  }
  await sql(databaseUrl, async (db) => {
    await crowdUsers(db);
    for (const [i, c] of CARDS.entries()) {
      await addCopies(db, ids[i]!, c.copies);
      await addRatings(db, ids[i]!, ...c.ratings);
    }
    // The rest of the total, never copied and never rated, so that none of them reaches the first page.
    const filler = TOTAL_PUBLIC - CARDS.length;
    const made = await db.query<{ id: string }>(
      `INSERT INTO "Program" (id, "ownerId", name, "unitSystem", visibility, "planHash")
       SELECT gen_random_uuid(), (SELECT id FROM "User" WHERE email = 'crowd1@crowd.test'),
              'Training block ' || n, 'METRIC', 'PUBLIC', md5('a' || n) || md5('b' || n)
       FROM generate_series(1, $1::int) n RETURNING id`,
      [filler],
    );
    let next = 0;
    for (const [tag, programs] of FILLER_TAGS) {
      for (let i = 0; i < programs; i++) {
        await db.query('INSERT INTO "ProgramTag" ("programId", key, name, position) VALUES ($1, $2, $3, 0)', [made.rows[next++]!.id, tag.toLowerCase(), tag]);
      }
    }
  });
}

/** The drawn reviews, in the drawn order, which is also the order of the app: newest first. */
const REVIEWS = [
  { by: "alex", program: "UL UFB Hypertrophy", days: 190, stars: 5, date: "2026-11-30", text: "Programming adjusts every week based on my RPE logs. Added 20 kg to my squat in one block." },
  { by: "sam", program: "Meet Peak 9", days: 130, stars: 5, date: "2026-10-18", text: "Hit a 15 kg total PR at my first meet. Attempt selection advice was spot on." },
  // Drawn as Dec 12, which would make it the first one.
  { by: "trainee", program: "FB X3 Strength", days: 100, stars: 4, date: "2026-10-12", text: "Great structure and quick feedback on form videos. Wish there were more accessory options." },
  { by: "morgan", program: "Bench Specialization", days: 400, stars: 5, date: "2026-09-02", text: "Bench went from 100 to 117.5 kg. Programs are clear and easy to follow on my phone." },
];
/** The stars of the other 19 reviews: 18, 3, 1, 1 and 0 in all. */
const MORE_STARS = [...Array<number>(15).fill(5), 4, 4, 3, 2];
const ACTIVE_TRAINEES = 12;

/** What the public profile frames draw: who the coach is, 12 active trainees and 23 reviews. */
export async function seedProfile(browser: Browser, base: string, databaseUrl: string): Promise<void> {
  await sessions(browser, base, REVIEWS.map((r) => `${r.by}@example.com`));
  await sql(databaseUrl, async (db) => {
    await db.query(
      `UPDATE "User" SET "displayName" = 'Coach Rivera', "acceptTrainees" = true, "createdAt" = '2025-03-04T10:00:00Z',
         bio = 'Strength coach. Powerlifting meets since 2015. I write simple, auto-regulated programs built around RPE.'
       WHERE email = $1`,
      [PEOPLE.coach],
    );
    const others = MORE_STARS.map((stars, i) => ({
      email: `crowd${i + 1}@crowd.test`, program: "Base block", days: 60, stars, date: `2026-08-${String(28 - i).padStart(2, "0")}`, text: i % 2 ? "" : "Clear plans.",
    }));
    const all = [...REVIEWS.map((r) => ({ ...r, email: `${r.by}@example.com` })), ...others];
    for (const [i, r] of all.entries()) {
      // A coached copy for each trainee. Whoever is no longer coached owns theirs.
      const active = i < ACTIVE_TRAINEES;
      const made = await db.query<{ id: string }>(
        `INSERT INTO "Program" (id, "ownerId", name, "unitSystem", "createdAt")
         SELECT gen_random_uuid(), id, $2, 'METRIC', now() - interval '3 years' FROM "User" WHERE email = $1 RETURNING id`,
        [active ? PEOPLE.coach : r.email, r.program],
      );
      const people = `(SELECT id FROM "User" WHERE email = '${PEOPLE.coach}'), (SELECT id FROM "User" WHERE email = $1)`;
      await db.query(
        `INSERT INTO "ProgramShare" (id, "programId", "sharedById", "recipientId", level, "createdAt", "revokedAt", "endReason", "noticeDismissedAt")
         SELECT gen_random_uuid(), $2, ${people}, 'TRAINEE', now() - make_interval(days => $3::int),
           CASE WHEN $4 THEN NULL ELSE now() END, CASE WHEN $4 THEN NULL ELSE 'COACH_ENDED'::"CoachingEndReason" END,
           CASE WHEN $4 THEN NULL ELSE now() END`,
        [r.email, made.rows[0]!.id, r.days, active],
      );
      await db.query(
        `INSERT INTO "CoachReview" ("coachId", "traineeId", stars, text, "programId", "createdAt", "updatedAt")
         SELECT ${people}, $2, $3, $4, $5::timestamptz, $5::timestamptz`,
        [r.email, r.stars, r.text, made.rows[0]!.id, `${r.date}T12:00:00Z`],
      );
    }
  });
}

/** Two requests to the coach, and one to someone who coaches nobody. */
async function requests(databaseUrl: string) {
  await sql(databaseUrl, async (db) => {
    await db.query('UPDATE "User" SET "acceptTrainees" = true WHERE email = $1', [PEOPLE.former]);
    for (const [coach, from, date] of [
      [PEOPLE.coach, PEOPLE.viewer, "2026-12-18"],
      [PEOPLE.coach, PEOPLE.rater, "2026-12-16"],
      [PEOPLE.former, PEOPLE.rater, "2026-12-17"],
    ]) {
      await db.query(
        `INSERT INTO "CoachingRequest" (id, "coachId", "requesterId", "createdAt")
         SELECT gen_random_uuid(), (SELECT id FROM "User" WHERE email = $1), (SELECT id FROM "User" WHERE email = $2), $3::timestamptz`,
        [coach, from, `${date}T12:00:00Z`],
      );
    }
  });
}

/** 38 ratings with a mean of 4.6, one of them the rater's 4, and 1,284 copies. */
async function popular(databaseUrl: string, programId: string) {
  await sql(databaseUrl, async (db) => {
    await addCopies(db, programId, 1284);
    await addRatings(db, programId, 23, 14);
    await db.query(
      `INSERT INTO "ProgramRating" ("programId", "userId", stars, "updatedAt")
       SELECT $1, id, 4, now() FROM "User" WHERE email = $2`,
      [programId, PEOPLE.rater],
    );
  });
}

/** The programs of the header, menu, notice and dialog frames. */
export async function seedPrograms(browser: Browser, base: string, databaseUrl: string): Promise<Seeded009> {
  const who = await sessions(browser, base, [...Object.values(PEOPLE), "rivera@example.com"]);
  const coach = who.coach!;
  const squat = await exerciseId(coach, base, "Barbell Squat");
  const name = "UL UFB";
  const tags = ["Hypertrophy", "Upper/lower", "Intermediate"];

  const draft = await program(coach, base, { name, tags, lift: squat });
  const bare = await program(coach, base, { name, days: 2, lift: squat });
  const published = await program(coach, base, { name, tags, days: 3, lift: squat, visibility: "PUBLIC" });
  await popular(databaseUrl, published);
  // Another owner, because one owner may not publish the same program twice and tags do not count.
  const plain = await program(who.rivera!, base, { name, days: 3, lift: squat, visibility: "PUBLIC" });
  await popular(databaseUrl, plain);

  const shared = await program(coach, base, { name, days: 4, lift: squat });
  await ok(coach, base, "POST", `/programs/${shared}/shares`, { email: PEOPLE.viewer, level: "VIEW_COPY" });

  const coach_ = async (email: string) => {
    const source = await program(coach, base, { name, days: 5, lift: squat });
    const share = (await ok(coach, base, "POST", `/programs/${source}/shares`, { email, level: "TRAINEE" })) as Json & { share: { id: string }; coachedCopyId: string };
    return { source, share };
  };
  const coached = (await coach_(PEOPLE.trainee)).share.coachedCopyId;
  const former = await coach_(PEOPLE.former);
  const r = await call(coach, base, "DELETE", `/programs/${former.share.coachedCopyId}/shares/${former.share.share.id}`, {});
  if (r.status >= 300) throw new Error(`ending coaching → ${r.status}`);

  await requests(databaseUrl);
  return { draft, bare, published, plain, shared, coached, ended: former.share.coachedCopyId };
}
