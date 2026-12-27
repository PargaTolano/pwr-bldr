import { Prisma, prisma, type Tx } from "../../db";
import { getProgramAccess, requireRole, type ProgramAccessInfo } from "../../lib/access/programAccess";
import { forbidden } from "../../middleware/errorHandler";
import { publicHandle } from "../../lib/publicHandle";
import {
  FEATURED_PROGRAMS,
  HUB_PAGE,
  HUB_TAGS,
  type HubProgram,
  type HubProgramList,
  type HubQuery,
  type HubTags,
  type ProgramCardData,
  type ProgramStats,
  tagKey,
} from "./schema";

/** Every order ends with the id, so that groups do not overlap (009 research R9). */
const ORDER = {
  popularity: Prisma.sql`copies DESC, lower(name), id`,
  stars: Prisma.sql`average DESC NULLS LAST, copies DESC, lower(name), id`,
  name: Prisma.sql`lower(name), id`,
};

const PUBLIC = Prisma.sql`p.visibility = 'PUBLIC' AND p."deletedAt" IS NULL`;

/** The text as a `LIKE` pattern that matches it anywhere, with `%` and `_` as plain text. */
const containing = (text: string) => `%${text.replace(/[\\%_]/g, "\\$&")}%`;

/** Programs that have every one of these tag keys. */
const withTags = (keys: string[]) =>
  keys.length === 0
    ? Prisma.sql`TRUE`
    : Prisma.sql`p.id IN (
        SELECT "programId" FROM "ProgramTag" WHERE key IN (${Prisma.join(keys)})
        GROUP BY "programId" HAVING count(*) = ${keys.length})`;

interface Row {
  id: string;
  name: string;
  description: string;
  handle: string;
  authorDeleted: boolean;
  copies: number;
  average: number | null;
}

/** A page of public programs. Only the card values are read: no content, no 1RMs. */
async function cards(where: Prisma.Sql, order: Prisma.Sql, limit: number, offset = 0): Promise<HubProgram[]> {
  const rows = await prisma.$queryRaw<Row[]>`
    SELECT p.id, p.name, p.description, u.handle, u."deletedAt" IS NOT NULL AS "authorDeleted",
      coalesce(c.copies, 0) AS copies, r.average
    FROM "Program" p
    JOIN "User" u ON u.id = p."ownerId"
    LEFT JOIN (
      SELECT "copiedFromId", count(*)::int AS copies FROM "Program"
      WHERE "copiedByOther" GROUP BY "copiedFromId"
    ) c ON c."copiedFromId" = p.id
    LEFT JOIN (
      SELECT "programId", avg(stars)::float8 AS average FROM "ProgramRating" GROUP BY "programId"
    ) r ON r."programId" = p.id
    WHERE ${PUBLIC} AND ${where}
    ORDER BY ${order}
    LIMIT ${limit} OFFSET ${offset}`;

  const ids = rows.map((row) => row.id);
  const [tags, weeks] = await Promise.all([
    prisma.programTag.findMany({ where: { programId: { in: ids } }, orderBy: { position: "asc" } }),
    prisma.week.findMany({
      where: { programId: { in: ids } },
      select: { programId: true, _count: { select: { days: { where: { type: "TRAINING" } } } } },
    }),
  ]);

  return rows.map((row) => {
    const own = weeks.filter((week) => week.programId === row.id);
    return {
      id: row.id,
      name: row.name,
      description: row.description,
      tags: tags.filter((tag) => tag.programId === row.id).map((tag) => tag.name),
      average: row.average === null ? null : Math.round(row.average * 10) / 10,
      copies: row.copies,
      weeks: own.length,
      daysPerWeek: Math.max(0, ...own.map((week) => week._count.days)),
      author: { handle: publicHandle(row), deleted: row.authorDeleted },
    };
  });
}

/** The author's programs. A deleted account has no profile, so its handle matches none. */
const byAuthor = (handle: string | undefined) =>
  handle === undefined
    ? Prisma.sql`TRUE`
    : Prisma.sql`p."ownerId" IN (
        SELECT id FROM "User" WHERE lower(handle) = lower(${handle}) AND "deletedAt" IS NULL)`;

/** The public programs of all users. */
export async function listPrograms({ q, tag, sort, by, offset }: HubQuery): Promise<HubProgramList> {
  const matches = Prisma.sql`p.name ILIKE ${containing(q)} AND ${withTags(tag)} AND ${byAuthor(by)}`;
  const [counts] = await prisma.$queryRaw<{ total: number; matching: number }[]>`
    SELECT count(*)::int AS total, count(*) FILTER (WHERE ${matches})::int AS matching
    FROM "Program" p WHERE ${PUBLIC}`;
  return {
    total: counts!.total,
    matching: counts!.matching,
    programs: await cards(matches, ORDER[sort], HUB_PAGE, offset),
  };
}

/** A user's most copied public programs, for their profile (009 FR-055). */
export async function featuredPrograms(ownerId: string): Promise<ProgramCardData[]> {
  const found = await cards(Prisma.sql`p."ownerId" = ${ownerId}::uuid`, ORDER.popularity, FEATURED_PROGRAMS);
  return found.map(({ author: _author, ...card }) => card);
}

/**
 * Tags of public programs that hold the text, so that nothing about private ones is told (FR-020):
 * each tag once, in its most used spelling, those that start with the text first, then by use.
 */
export async function suggestTags(q: string): Promise<HubTags> {
  const key = tagKey(q);
  const rows = await prisma.$queryRaw<{ name: string }[]>`
    SELECT (array_agg(name ORDER BY uses DESC, name))[1] AS name
    FROM (
      SELECT t.key, t.name, count(*) AS uses
      FROM "ProgramTag" t JOIN "Program" p ON p.id = t."programId"
      WHERE ${PUBLIC} AND t.key LIKE ${containing(key)}
      GROUP BY t.key, t.name
    ) spellings
    GROUP BY key
    ORDER BY starts_with(key, ${key}) DESC, sum(uses) DESC, key
    LIMIT ${HUB_TAGS}`;
  return { tags: rows.map((row) => row.name) };
}

/**
 * A program's average, ratings and copies, and the caller's own rating. Sent to the owner, and to
 * those who may rate it while it is public (009 data-model, Access).
 */
export async function programStats(tx: Tx, userId: string, access: ProgramAccessInfo): Promise<ProgramStats | null> {
  const { role, program } = access;
  const shown =
    role === "OWNER" || (program.visibility === "PUBLIC" && role !== "TRAINEE" && role !== "FORMER_COACH");
  if (!shown) return null;
  const ratings = await tx.programRating.aggregate({
    where: { programId: program.id },
    _avg: { stars: true },
    _count: true,
  });
  const mine = await tx.programRating.findUnique({
    where: { programId_userId: { programId: program.id, userId } },
  });
  const copies = await tx.program.count({ where: { copiedFromId: program.id, copiedByOther: true } });
  const average = ratings._avg.stars;
  return {
    average: average === null ? null : Math.round(average * 10) / 10,
    ratings: ratings._count,
    copies,
    myRating: mine?.stars ?? null,
  };
}

/** Anyone but the owner rates a program, and only while it is public (FR-014). */
async function ratingAccess(userId: string, programId: string): Promise<ProgramAccessInfo> {
  const access = await getProgramAccess(prisma, userId, programId);
  requireRole(access, ["FULL", "VIEW_COPY", "VISITOR"]);
  if (access.program.visibility !== "PUBLIC") throw forbidden("Only public programs can be rated.");
  return access;
}

/** One rating for each user: a second one replaces the first. */
export async function rateProgram(userId: string, programId: string, stars: number): Promise<ProgramStats> {
  const access = await ratingAccess(userId, programId);
  await prisma.programRating.upsert({
    where: { programId_userId: { programId, userId } },
    create: { programId, userId, stars },
    update: { stars },
  });
  return (await programStats(prisma, userId, access))!;
}

export async function removeRating(userId: string, programId: string): Promise<ProgramStats> {
  const access = await ratingAccess(userId, programId);
  await prisma.programRating.deleteMany({ where: { programId, userId } });
  return (await programStats(prisma, userId, access))!;
}
