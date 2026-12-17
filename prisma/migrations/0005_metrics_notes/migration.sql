-- 004 research R4: metrics, metric storage, set notes and failure reasons.

-- AlterEnum: the three new column types.
ALTER TYPE "ColumnType" ADD VALUE 'TIME';
ALTER TYPE "ColumnType" ADD VALUE 'DISTANCE';
ALTER TYPE "ColumnType" ADD VALUE 'POWER';

-- The existing set notes already say why a set was not completed: rename them, keeping the text
-- (FR-024), and add the new trainee notes field empty.
ALTER TABLE "ExerciseSet" RENAME COLUMN "notes" TO "failureReason";
ALTER TABLE "ExerciseSet" ADD COLUMN "notes" TEXT NOT NULL DEFAULT '';

-- Their feedback bookkeeping moves with the rename (R-18).
UPDATE "ExerciseSet"
SET "feedbackMeta" = ("feedbackMeta" - 'notes') || jsonb_build_object('failureReason', "feedbackMeta" -> 'notes')
WHERE "feedbackMeta" ? 'notes';

-- 1RMs keep up to 4 decimals, in kg.
ALTER TABLE "ProgramOneRepMax" ALTER COLUMN "value" TYPE DECIMAL(12, 4);
ALTER TABLE "ProgramOneRepMax" ALTER COLUMN "sourceWeight" TYPE DECIMAL(12, 4);

-- Imperial programs: every stored weight becomes kg (004 research R4). The factor is the one in
-- the calc library's lbsToKg; migration.test.ts checks the results against it.
UPDATE "ExerciseSet" AS s
SET "values" = jsonb_set(
  s."values",
  ARRAY[c."id"::text, 'value'],
  to_jsonb(round((s."values" -> c."id"::text ->> 'value')::numeric * 0.453592, 4))
)
FROM "BlockExercise" be, "Block" b, "Day" d, "Week" w, "Program" p, "Column" c
WHERE s."blockExerciseId" = be."id"
  AND be."blockId" = b."id"
  AND b."dayId" = d."id"
  AND d."weekId" = w."id"
  AND w."programId" = p."id"
  AND c."blockId" = b."id"
  AND c."type" = 'WEIGHT'
  AND p."unitSystem" = 'IMPERIAL'
  AND jsonb_typeof(s."values" -> c."id"::text -> 'value') = 'number';

UPDATE "ExerciseSet" AS s
SET "performed" = jsonb_set(
  s."performed",
  ARRAY[c."id"::text],
  to_jsonb(round((s."performed" ->> c."id"::text)::numeric * 0.453592, 4))
)
FROM "BlockExercise" be, "Block" b, "Day" d, "Week" w, "Program" p, "Column" c
WHERE s."blockExerciseId" = be."id"
  AND be."blockId" = b."id"
  AND b."dayId" = d."id"
  AND d."weekId" = w."id"
  AND w."programId" = p."id"
  AND c."blockId" = b."id"
  AND c."type" = 'WEIGHT'
  AND c."feedbackable"
  AND p."unitSystem" = 'IMPERIAL'
  AND s."performed" ? c."id"::text;

UPDATE "ProgramOneRepMax" AS o
SET "value" = round(o."value" * 0.453592, 4),
    "sourceWeight" = round(o."sourceWeight" * 0.453592, 4)
FROM "Program" p
WHERE o."programId" = p."id" AND p."unitSystem" = 'IMPERIAL';
