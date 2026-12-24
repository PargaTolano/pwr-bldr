import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import pg from "pg";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { appendConversionEntries } from "../src/modules/programs/service";
import { close, createProgram, loggedIn, prisma, reset, savedProgram, seedExercises } from "./helpers";

const sql = (name: string) =>
  readFileSync(new URL(`../../../prisma/migrations/${name}/migration.sql`, import.meta.url), "utf8");

const SCHEMA = "migration0008_test";
const BEFORE = [
  "0001_init", "0002_sets_custom_exercises", "0003_linked_weight_percentage",
  "0004_sharing_feedback", "0005_metrics_notes", "0006_performed_at",
];
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
const query = async (text: string, values: unknown[] = []) => (await client.query(text, values)).rows;

/** Prisma runs a migration file as one transaction. */
async function migrate(name: string) {
  await client.query("BEGIN");
  try {
    await client.query(sql(name));
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}

const user = async () => {
  const id = randomUUID();
  await client.query(`INSERT INTO "User" VALUES ($1, $2, 'x', now(), now(), NULL)`, [id, `${id}@example.com`]);
  return id;
};

/** A program whose first history entry records its first owner. */
async function program(owner: string, firstOwner = owner, copiedFromId: string | null = null) {
  const id = randomUUID();
  await client.query(`INSERT INTO "Program" ("id","ownerId","name","unitSystem","copiedFromId") VALUES ($1,$2,'P','METRIC',$3)`, [id, owner, copiedFromId]);
  await client.query(
    `INSERT INTO "ProgramHistory" ("id","programId","sequence","ownerId","snapshot","hash") VALUES ($1,$2,1,$3,'{}',$4)`,
    [randomUUID(), id, firstOwner, (randomUUID() + randomUUID()).replaceAll("-", "").slice(0, 64)],
  );
  return id;
}

const share = (programId: string, recipient: string, sharedBy: string, level: string, revokedAt: Date | null) =>
  client.query(
    `INSERT INTO "ProgramShare" ("id","programId","recipientId","sharedById","level","revokedAt") VALUES ($1,$2,$3,$4,$5,$6)`,
    [randomUUID(), programId, recipient, sharedBy, level, revokedAt],
  );

describe("migration 0008: existing data (research R4, R8)", () => {
  beforeAll(() => client.connect());
  afterAll(() => client.end());
  beforeEach(async () => {
    await client.query(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE; CREATE SCHEMA ${SCHEMA}; SET search_path TO ${SCHEMA}, public`);
    for (const name of BEFORE) await migrate(name);
  });
  afterEach(() => client.query(`DROP SCHEMA ${SCHEMA} CASCADE`));

  it("makes every program private and marks only copies made by another user", async () => {
    const [coach, other, trainee] = [await user(), await user(), await user()];
    const source = await program(coach);
    const byOther = await program(other, other, source);
    const own = await program(coach, coach, source);
    const coached = await program(coach, coach, source);
    await share(coached, trainee, coach, "TRAINEE", null);
    // Coaching ended: the copy now belongs to the trainee, its history began with the coach.
    const ended = await program(trainee, coach, source);
    const revoked = new Date("2026-05-01T10:00:00Z");
    await share(ended, trainee, coach, "TRAINEE", revoked);
    await share(source, other, coach, "VIEW_COPY", revoked);

    await migrate("0008_hub_profiles");

    const rows = await query(`SELECT "id", "visibility", "description", "copiedByOther", "planHash" FROM "Program"`);
    for (const row of rows) expect(row).toMatchObject({ visibility: "PRIVATE", description: "", planHash: null });
    const copied = Object.fromEntries(rows.map((r) => [r.id, r.copiedByOther]));
    expect(copied).toEqual({ [source]: false, [byOther]: true, [own]: false, [coached]: false, [ended]: false });

    const links = await query(`SELECT "programId", "level", "endReason", "noticeDismissedAt" FROM "ProgramShare"`);
    const of = (programId: string) => links.find((l) => l.programId === programId)!;
    expect(of(ended)).toMatchObject({ endReason: "COACH_ENDED", noticeDismissedAt: revoked });
    expect(of(coached)).toMatchObject({ endReason: null, noticeDismissedAt: null });
    expect(of(source)).toMatchObject({ endReason: null, noticeDismissedAt: null });
  });

  it("enforces the rules of data-model.md", async () => {
    const [a, b] = [await user(), await user()];
    const first = await program(a);
    const second = await program(a);
    await migrate("0008_hub_profiles");

    const publish = (id: string, hash: string | null) =>
      client.query(`UPDATE "Program" SET "visibility" = 'PUBLIC', "planHash" = $2 WHERE "id" = $1`, [id, hash]);
    await expect(publish(first, null)).rejects.toThrow(/check/i);
    await publish(first, "a".repeat(64));
    await expect(publish(second, "a".repeat(64))).rejects.toThrow(/Program_published_plan_key/);

    const rate = (stars: number) =>
      client.query(`INSERT INTO "ProgramRating" ("programId","userId","stars","updatedAt") VALUES ($1,$2,$3,now())`, [first, b, stars]);
    await expect(rate(0)).rejects.toThrow(/check/i);
    await expect(rate(6)).rejects.toThrow(/check/i);
    await rate(5);

    const review = (coach: string, trainee: string, text: string) =>
      client.query(
        `INSERT INTO "CoachReview" ("coachId","traineeId","stars","text","programId","updatedAt") VALUES ($1,$2,5,$3,$4,now())`,
        [coach, trainee, text, first],
      );
    await expect(review(a, a, "")).rejects.toThrow(/check/i);
    await expect(review(a, b, "x".repeat(501))).rejects.toThrow(/check/i);
    await review(a, b, "x".repeat(500));

    const ask = (coach: string, requester: string) =>
      client.query(`INSERT INTO "CoachingRequest" ("id","coachId","requesterId") VALUES ($1,$2,$3)`, [randomUUID(), coach, requester]);
    await expect(ask(a, a)).rejects.toThrow(/check/i);
    await ask(a, b);
    await expect(ask(a, b)).rejects.toThrow(/CoachingRequest_pending_key/);

    await client.query(`INSERT INTO "ProgramOneRepMax" ("id","programId","exerciseId","value") SELECT $1, $2, "id", NULL FROM "Exercise" LIMIT 1`, [randomUUID(), first]);
  });
});

describe("migration 0008: history (research R7)", () => {
  beforeEach(async () => {
    await reset();
    await seedExercises();
  });
  afterAll(close);

  it("leaves convertHistory nothing to record for programs with default values", async () => {
    const agent = await loggedIn();
    await createProgram(agent, "Empty");
    await savedProgram(agent);
    const before = await prisma.programHistory.count();

    expect(await appendConversionEntries()).toBe(0);
    expect(await prisma.programHistory.count()).toBe(before);
    const latest = await prisma.programHistory.findFirstOrThrow({ orderBy: { createdAt: "desc" } });
    for (const key of ["visibility", "description", "tags"]) expect(latest.snapshot).not.toHaveProperty(key);
  });
});

/** The account feature merged after Part A, so `0007` also runs on databases that have `0008` (T063). */
describe("migrations 0007 and 0008 in either order", () => {
  const db = new pg.Client({ connectionString: process.env.DATABASE_URL });
  const OTHER = "migration_order_test";
  beforeAll(() => db.connect());
  afterAll(async () => {
    await db.query(`DROP SCHEMA IF EXISTS ${OTHER} CASCADE`);
    await db.end();
  });

  async function schemaAfter(names: string[]) {
    await db.query(`DROP SCHEMA IF EXISTS ${OTHER} CASCADE; CREATE SCHEMA ${OTHER}; SET search_path TO ${OTHER}, public`);
    for (const name of names) await db.query(`BEGIN; ${sql(name)}; COMMIT`);
    const rows = async (text: string) => (await db.query(text, [OTHER])).rows;
    return {
      columns: await rows(`SELECT table_name, column_name, udt_name, is_nullable, column_default
        FROM information_schema.columns WHERE table_schema = $1 ORDER BY table_name, column_name`),
      indexes: await rows(`SELECT indexname, indexdef FROM pg_indexes WHERE schemaname = $1 ORDER BY indexname`),
      constraints: await rows(`SELECT conname, pg_get_constraintdef(c.oid) AS def FROM pg_constraint c
        JOIN pg_namespace n ON n.oid = c.connamespace WHERE n.nspname = $1 ORDER BY conname, def`),
    };
  }

  it("ends with the same schema", async () => {
    const inOrder = await schemaAfter([...BEFORE, "0007_auth_profiles", "0008_hub_profiles"]);
    const hubFirst = await schemaAfter([...BEFORE, "0008_hub_profiles", "0007_auth_profiles"]);
    expect(inOrder.columns.map((c) => c.column_name)).toContain("handle");
    expect(hubFirst).toEqual(inOrder);
  });
});
