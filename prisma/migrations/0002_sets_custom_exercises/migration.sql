-- Set tables and custom exercises. Converts existing data without loss.

-- The old Sets value had no practical limit: stop rather than truncate.
DO $$
DECLARE offending text;
BEGIN
  SELECT string_agg(r."id"::text, ', ') INTO offending
  FROM "Row" r
  JOIN "Column" c ON c."blockId" = r."blockId" AND c."type" = 'SETS'
  WHERE (r."values" -> c."id"::text ->> 'value')::numeric > 100;
  IF offending IS NOT NULL THEN
    RAISE EXCEPTION 'More than 100 sets in rows: %', offending;
  END IF;
END $$;

-- Catalog: a uuid key; the old string id becomes the slug.
ALTER TABLE "Row" DROP CONSTRAINT "Row_exerciseId_fkey";
ALTER TABLE "ProgramOneRepMax" DROP CONSTRAINT "ProgramOneRepMax_exerciseId_fkey";

ALTER TABLE "Exercise" RENAME COLUMN "id" TO "slug";
ALTER TABLE "Exercise" DROP CONSTRAINT "Exercise_pkey";
ALTER TABLE "Exercise"
  ADD COLUMN "id" UUID NOT NULL DEFAULT gen_random_uuid(),
  ADD COLUMN "createdById" UUID,
  ADD COLUMN "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "Exercise" ALTER COLUMN "id" DROP DEFAULT;
ALTER TABLE "Exercise" ADD CONSTRAINT "Exercise_pkey" PRIMARY KEY ("id");

UPDATE "Row" r SET "exerciseId" = e."id"::text FROM "Exercise" e WHERE e."slug" = r."exerciseId";
UPDATE "ProgramOneRepMax" m SET "exerciseId" = e."id"::text FROM "Exercise" e WHERE e."slug" = m."exerciseId";
ALTER TABLE "Row" ALTER COLUMN "exerciseId" TYPE UUID USING "exerciseId"::uuid;
ALTER TABLE "ProgramOneRepMax" ALTER COLUMN "exerciseId" TYPE UUID USING "exerciseId"::uuid;

CREATE INDEX "Exercise_slug_idx" ON "Exercise"("slug");
CREATE UNIQUE INDEX "Exercise_seeded_slug_key" ON "Exercise"("slug") WHERE "createdById" IS NULL;

-- Rows become exercises holding sets.
CREATE TABLE "BlockExercise" (
    "id" UUID NOT NULL,
    "blockId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "exerciseId" UUID NOT NULL,

    CONSTRAINT "BlockExercise_pkey" PRIMARY KEY ("id")
);

CREATE TABLE "ExerciseSet" (
    "id" UUID NOT NULL,
    "blockExerciseId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "values" JSONB NOT NULL,

    CONSTRAINT "ExerciseSet_pkey" PRIMARY KEY ("id")
);

INSERT INTO "BlockExercise" ("id", "blockId", "position", "exerciseId")
SELECT "id", "blockId", "position", "exerciseId" FROM "Row";

INSERT INTO "ExerciseSet" ("id", "blockExerciseId", "position", "values")
SELECT gen_random_uuid(), r."id", n - 1,
       CASE WHEN c."id" IS NULL THEN r."values" ELSE r."values" - c."id"::text END
FROM "Row" r
LEFT JOIN "Column" c ON c."blockId" = r."blockId" AND c."type" = 'SETS'
CROSS JOIN LATERAL generate_series(
  1, COALESCE((r."values" -> c."id"::text ->> 'value')::int, 1)
) AS n;

DROP TABLE "Row";

-- The exercise and sets columns no longer exist.
DELETE FROM "Column" WHERE "type" IN ('EXERCISE', 'SETS');
ALTER TYPE "ColumnType" RENAME TO "ColumnType_old";
CREATE TYPE "ColumnType" AS ENUM ('REPS', 'WEIGHT', 'PERCENTAGE', 'RPE', 'RIR');
ALTER TABLE "Column" ALTER COLUMN "type" TYPE "ColumnType" USING "type"::text::"ColumnType";
DROP TYPE "ColumnType_old";

CREATE UNIQUE INDEX "BlockExercise_blockId_exerciseId_key" ON "BlockExercise"("blockId", "exerciseId");
CREATE INDEX "ExerciseSet_blockExerciseId_idx" ON "ExerciseSet"("blockExerciseId");

ALTER TABLE "BlockExercise" ADD CONSTRAINT "BlockExercise_blockId_fkey" FOREIGN KEY ("blockId") REFERENCES "Block"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "BlockExercise" ADD CONSTRAINT "BlockExercise_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ExerciseSet" ADD CONSTRAINT "ExerciseSet_blockExerciseId_fkey" FOREIGN KEY ("blockExerciseId") REFERENCES "BlockExercise"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Exercise" ADD CONSTRAINT "Exercise_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "ProgramOneRepMax" ADD CONSTRAINT "ProgramOneRepMax_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
