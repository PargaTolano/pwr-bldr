import { Prisma, prisma } from "../../db";
import { publicHandle } from "../users/service";
import { HUB_PAGE, type HubProgramList, type HubQuery } from "./schema";

/** Every order ends with the id, so that groups do not overlap (009 research R9). */
const ORDER = {
  popularity: Prisma.sql`copies DESC, lower(name), id`,
  stars: Prisma.sql`average DESC NULLS LAST, copies DESC, lower(name), id`,
  name: Prisma.sql`lower(name), id`,
};

const PUBLIC = Prisma.sql`p.visibility = 'PUBLIC' AND p."deletedAt" IS NULL`;

interface Row {
  id: string;
  name: string;
  description: string;
  email: string;
  authorDeleted: boolean;
  copies: number;
  average: number | null;
}

/** The public programs of all users. Only the card values are read: no content, no 1RMs. */
export async function listPrograms({ q, sort, offset }: HubQuery): Promise<HubProgramList> {
  const pattern = `%${q.replace(/[\\%_]/g, "\\$&")}%`;
  const [counts] = await prisma.$queryRaw<{ total: number; matching: number }[]>`
    SELECT count(*)::int AS total, count(*) FILTER (WHERE p.name ILIKE ${pattern})::int AS matching
    FROM "Program" p WHERE ${PUBLIC}`;
  const rows = await prisma.$queryRaw<Row[]>`
    SELECT p.id, p.name, p.description, u.email, u."deletedAt" IS NOT NULL AS "authorDeleted",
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
    WHERE ${PUBLIC} AND p.name ILIKE ${pattern}
    ORDER BY ${ORDER[sort]}
    LIMIT ${HUB_PAGE} OFFSET ${offset}`;

  const ids = rows.map((row) => row.id);
  const [tags, weeks] = await Promise.all([
    prisma.programTag.findMany({ where: { programId: { in: ids } }, orderBy: { position: "asc" } }),
    prisma.week.findMany({
      where: { programId: { in: ids } },
      select: { programId: true, _count: { select: { days: { where: { type: "TRAINING" } } } } },
    }),
  ]);

  return {
    total: counts!.total,
    matching: counts!.matching,
    programs: rows.map((row) => {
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
    }),
  };
}
