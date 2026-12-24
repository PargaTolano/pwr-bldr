import { readdirSync, readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import pg from "pg";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

const dir = new URL("../../../prisma/migrations/", import.meta.url);
const sql = (name: string) => readFileSync(new URL(`${name}/migration.sql`, dir), "utf8");
const names = readdirSync(dir).filter((n) => /^\d{4}_/.test(n)).sort();

const SCHEMA = "migration_0007_test";
const client = new pg.Client({ connectionString: process.env.DATABASE_URL });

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

let day = 0;
/** Users created in call order, a day apart. */
async function user(email: string) {
  const id = randomUUID();
  day += 1;
  await client.query(
    `INSERT INTO "User" ("id","email","passwordHash","createdAt","updatedAt") VALUES ($1,$2,'x',$3,$3)`,
    [id, email, new Date(Date.UTC(2026, 0, day))],
  );
  return id;
}

const handles = async (ids: string[]) => {
  const { rows } = await client.query(`SELECT "id","handle" FROM "User"`);
  return ids.map((id) => rows.find((r) => r.id === id)?.handle);
};

beforeAll(() => client.connect());
afterAll(() => client.end());
beforeEach(async () => {
  await client.query(`DROP SCHEMA IF EXISTS ${SCHEMA} CASCADE; CREATE SCHEMA ${SCHEMA}; SET search_path TO ${SCHEMA}, public`);
  for (const name of names.filter((n) => n < "0007")) await migrate(name);
});
afterEach(() => client.query(`DROP SCHEMA ${SCHEMA} CASCADE`));

const run = () => migrate("0007_auth_profiles");

describe("migration 0007", () => {
  it("makes a handle from the email before the last @, keeping the ids", async () => {
    const ids = [await user("ana.lift@example.com"), await user('"a@b"@example.com')];
    await run();
    expect(await handles(ids)).toEqual(["ana.lift", '"a@b"']);
  });

  it("gives collisions ignoring case the lowest number nobody has or will get", async () => {
    const first = await user("sam@a.com");
    const second = await user("Sam@b.com");
    const third = await user("sam@c.com");
    // Created last, but its own email gives it "sam2": the others must skip that number.
    const two = await user("sam2@d.com");
    await run();
    expect(await handles([first, second, third, two])).toEqual(["sam", "Sam3", "sam4", "sam2"]);
  });

  it("keeps handles outside the new limits", async () => {
    const long = "x".repeat(40);
    const ids = [await user("jo@example.com"), await user(`${long}@example.com`)];
    await run();
    expect(await handles(ids)).toEqual(["jo", long]);
  });

  it("refuses a second handle that differs only in case", async () => {
    const [a, b] = [await user("kim@a.com"), await user("lee@a.com")];
    await run();
    await expect(client.query(`UPDATE "User" SET "handle" = 'KIM' WHERE "id" = $1`, [b])).rejects.toThrow(/unique/);
    expect(await handles([a!])).toEqual(["kim"]);
  });

  it("drops the session table and gives every user the profile defaults", async () => {
    const id = await user("pat@example.com");
    await run();
    const tables = await client.query(`SELECT table_name FROM information_schema.tables WHERE table_schema = $1`, [SCHEMA]);
    expect(tables.rows.map((r) => r.table_name)).not.toContain("session");
    expect(tables.rows.map((r) => r.table_name)).toContain("TwoFactorRemoval");
    const { rows } = await client.query(`SELECT * FROM "User" WHERE "id" = $1`, [id]);
    expect(rows[0]).toMatchObject({
      showReviews: true, featurePrograms: true, acceptTrainees: false, primaryMethod: "EMAIL",
      hasPassword: true, authLinkedAt: null, passwordHash: "x",
    });
  });
});
