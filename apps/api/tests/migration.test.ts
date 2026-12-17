import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { toKg } from "@pwr-bldr/shared";
import pg from "pg";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

const sql = (name: string) =>
  readFileSync(new URL(`../../../prisma/migrations/${name}/migration.sql`, import.meta.url), "utf8");

const SCHEMA = "migration_test";
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });
const ids = {
  user: randomUUID(), program: randomUUID(), week: randomUUID(), day: randomUUID(), block: randomUUID(),
  exCol: randomUUID(), sets: randomUUID(), weight: randomUUID(), rpe: randomUUID(),
  rowA: randomUUID(), rowB: randomUUID(),
};
const computed = {
  [ids.weight]: { value: 80, source: "computed" },
  [ids.rpe]: { value: 7, source: "computed" },
};

async function seed(sets: number) {
  await client.query(`INSERT INTO "User" VALUES ($1, 'm@example.com', 'x', now(), now(), NULL)`, [ids.user]);
  await client.query(`INSERT INTO "Program" ("id","ownerId","name","unitSystem") VALUES ($1,$2,'P','METRIC')`, [ids.program, ids.user]);
  await client.query(`INSERT INTO "Week" VALUES ($1,$2,0)`, [ids.week, ids.program]);
  await client.query(`INSERT INTO "Day" VALUES ($1,$2,0,'TRAINING',NULL)`, [ids.day, ids.week]);
  await client.query(`INSERT INTO "Block" ("id","dayId","position","title") VALUES ($1,$2,0,'B')`, [ids.block, ids.day]);
  for (const [i, [id, type]] of ([[ids.exCol, "EXERCISE"], [ids.sets, "SETS"], [ids.weight, "WEIGHT"], [ids.rpe, "RPE"]] as const).entries()) {
    await client.query(`INSERT INTO "Column" VALUES ($1,$2,$3,$4,$5,NULL)`, [id, ids.block, i, type, type]);
  }
  for (const id of ["Barbell_Squat", "Plank"]) {
    await client.query(`INSERT INTO "Exercise" VALUES ($1,$1,'{}','{}',NULL,NULL,NULL,NULL,NULL,'{}','{}')`, [id]);
  }
  await client.query(`INSERT INTO "Row" VALUES ($1,$2,0,'Barbell_Squat',$3)`, [ids.rowA, ids.block, { [ids.sets]: { value: sets }, ...computed }]);
  await client.query(`INSERT INTO "Row" VALUES ($1,$2,1,'Plank','{}')`, [ids.rowB, ids.block]);
  await client.query(`INSERT INTO "ProgramOneRepMax" VALUES ($1,$2,'Barbell_Squat',100,NULL,NULL)`, [randomUUID(), ids.program]);
}

/** Prisma runs a migration file as one transaction. */
async function migrate(name = "0002_sets_custom_exercises") {
  await client.query("BEGIN");
  try {
    await client.query(sql(name));
    await client.query("COMMIT");
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  }
}

const query = async (text: string) => (await client.query(text)).rows;

beforeAll(() => client.connect());
afterAll(() => client.end());
beforeEach(async () => {
  await client.query(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE; CREATE SCHEMA ${SCHEMA}; SET search_path TO ${SCHEMA}, public`);
  // The first migration names the public schema only to create it, so it lands in the scratch one.
  await client.query(sql("0001_init"));
});
afterEach(() => client.query(`DROP SCHEMA ${SCHEMA} CASCADE`));

describe("migration 0002", () => {
  it("turns rows into exercises with sets without losing anything", async () => {
    await seed(4);
    await migrate();
    const sets = await query(`SELECT "blockExerciseId" AS ex, "position", "values" FROM "ExerciseSet" ORDER BY ex, "position"`);
    const squat = sets.filter((s) => s.ex === ids.rowA);
    expect(squat.map((s) => s.position)).toEqual([0, 1, 2, 3]);
    for (const set of squat) expect(set.values).toEqual(computed);
    expect(sets.filter((s) => s.ex === ids.rowB)).toMatchObject([{ position: 0, values: {} }]);

    const linked = await query(
      `SELECT e."slug" FROM "BlockExercise" b JOIN "Exercise" e ON e."id" = b."exerciseId" ORDER BY b."position"`,
    );
    expect(linked.map((r) => r.slug)).toEqual(["Barbell_Squat", "Plank"]);
    const maxes = await query(
      `SELECT e."slug", m."value" FROM "ProgramOneRepMax" m JOIN "Exercise" e ON e."id" = m."exerciseId"`,
    );
    expect(maxes).toEqual([{ slug: "Barbell_Squat", value: "100.0" }]);
    expect((await query(`SELECT "type" FROM "Column" ORDER BY "position"`)).map((c) => c.type)).toEqual(["WEIGHT", "RPE"]);
  });

  it("stops, changing nothing, on more than 100 sets", async () => {
    await seed(101);
    await expect(migrate()).rejects.toThrow(ids.rowA);
    expect(await query(`SELECT count(*)::int AS n FROM "Row"`)).toEqual([{ n: 2 }]);
  });
});

describe("migration 0004", () => {
  it("adds feedback fields with defaults and keeps one active share per recipient", async () => {
    await seed(2);
    await migrate();
    await migrate("0003_linked_weight_percentage");
    await client.query(`UPDATE "Program" SET "version" = 5`);
    await migrate("0004_sharing_feedback");

    const sets = await query(`SELECT "status", "notes", "performed", "feedbackMeta" FROM "ExerciseSet"`);
    expect(sets.length).toBeGreaterThan(0);
    for (const set of sets) {
      expect(set).toEqual({ status: "PENDING", notes: "", performed: {}, feedbackMeta: {} });
    }
    const columns = await query(`SELECT "feedbackable" FROM "Column"`);
    expect(columns.every((c) => c.feedbackable === false)).toBe(true);
    expect(await query(`SELECT "version", "editVersion" FROM "Program"`)).toEqual([{ version: 5, editVersion: 5 }]);

    const recipient = randomUUID();
    await client.query(`INSERT INTO "User" VALUES ($1, 'r@example.com', 'x', now(), now(), NULL)`, [recipient]);
    const share = (revoked: boolean) =>
      client.query(
        `INSERT INTO "ProgramShare" ("id","programId","recipientId","sharedById","level","revokedAt") VALUES ($1,$2,$3,$4,'FULL',$5)`,
        [randomUUID(), ids.program, recipient, ids.user, revoked ? new Date() : null],
      );
    await share(true);
    await share(false);
    await expect(share(false)).rejects.toThrow(/ProgramShare_active_key/);
  });
});

describe("migration 0005", () => {
  /** An imperial program with one weight column, set values, performed values and a 1RM, at 0004. */
  async function seedImperial() {
    const program = randomUUID();
    const block = randomUUID();
    const day = randomUUID();
    const week = randomUUID();
    const weight = randomUUID();
    const blockExercise = randomUUID();
    // Exercises have a UUID id since 0002; the slug is what the seed names them by.
    const [{ id: squat }] = await query(`SELECT "id" FROM "Exercise" WHERE "slug" = 'Barbell_Squat'`);
    await client.query(`INSERT INTO "Program" ("id","ownerId","name","unitSystem") VALUES ($1,$2,'Imperial',$3)`, [program, ids.user, "IMPERIAL"]);
    await client.query(`INSERT INTO "Week" ("id","programId","position") VALUES ($1,$2,1)`, [week, program]);
    await client.query(`INSERT INTO "Day" ("id","weekId","position","type") VALUES ($1,$2,0,'TRAINING')`, [day, week]);
    await client.query(`INSERT INTO "Block" ("id","dayId","position","title") VALUES ($1,$2,0,'Lift')`, [block, day]);
    await client.query(
      `INSERT INTO "Column" ("id","blockId","position","name","type","feedbackable") VALUES ($1,$2,0,'Weight','WEIGHT',true)`,
      [weight, block],
    );
    await client.query(`INSERT INTO "BlockExercise" ("id","blockId","position","exerciseId") VALUES ($1,$2,0,$3)`, [blockExercise, block, squat]);
    await client.query(
      `INSERT INTO "ExerciseSet" ("id","blockExerciseId","position","values","status","notes","performed","feedbackMeta")
       VALUES ($1,$2,0,$3,'ATTEMPTED','failed last rep',$4,$5)`,
      [randomUUID(), blockExercise, { [weight]: { value: 225, source: "manual" } }, { [weight]: 230 }, { notes: { version: 3, byTrainee: true } }],
    );
    await client.query(`INSERT INTO "ProgramOneRepMax" ("id","programId","exerciseId","value","sourceWeight","sourceReps") VALUES ($1,$2,$3,315.5,275,NULL)`, [randomUUID(), program, squat]);
    return { program, weight };
  }

  it("converts imperial weights and 1RMs to kg with the shared conversion", async () => {
    await seed(2);
    await migrate();
    await migrate("0003_linked_weight_percentage");
    await migrate("0004_sharing_feedback");
    const { weight } = await seedImperial();
    await migrate("0005_metrics_notes");

    const [set] = await query(
      `SELECT s."values", s."performed" FROM "ExerciseSet" s JOIN "BlockExercise" b ON b."id" = s."blockExerciseId" WHERE b."position" = 0 AND s."values" ? '${weight}'`,
    );
    expect(set.values[weight].value).toBe(toKg(225, "lbs"));
    expect(set.performed[weight]).toBeCloseTo(toKg(230, "lbs"), 4);

    const [max] = await query(`SELECT "value", "sourceWeight" FROM "ProgramOneRepMax" WHERE "value" <> 100`);
    // The seeded 1RM of 100 is metric and must not change.
    expect(Number(max.value)).toBe(toKg(315.5, "lbs"));
    expect(Number(max.sourceWeight)).toBe(toKg(275, "lbs"));
  });

  it("leaves metric programs unchanged", async () => {
    await seed(2);
    await migrate();
    await migrate("0003_linked_weight_percentage");
    await migrate("0004_sharing_feedback");
    await migrate("0005_metrics_notes");
    const [set] = await query(`SELECT "values" FROM "ExerciseSet" WHERE "values" ? '${ids.weight}' LIMIT 1`);
    expect(set.values[ids.weight].value).toBe(80);
  });

  it("keeps set notes as the failure reason and starts new notes empty", async () => {
    await seed(2);
    await migrate();
    await migrate("0003_linked_weight_percentage");
    await migrate("0004_sharing_feedback");
    await seedImperial();
    await migrate("0005_metrics_notes");

    const sets = await query(`SELECT "failureReason", "notes", "feedbackMeta" FROM "ExerciseSet" WHERE "failureReason" <> ''`);
    expect(sets).toEqual([
      { failureReason: "failed last rep", notes: "", feedbackMeta: { failureReason: { version: 3, byTrainee: true } } },
    ]);
  });

  it("accepts the time, distance and power column types", async () => {
    await seed(2);
    await migrate();
    await migrate("0003_linked_weight_percentage");
    await migrate("0004_sharing_feedback");
    await migrate("0005_metrics_notes");
    const types = await query(`SELECT unnest(enum_range(NULL::"ColumnType"))::text AS type`);
    expect(types.map((row) => row.type)).toEqual(expect.arrayContaining(["TIME", "DISTANCE", "POWER"]));
  });
});
