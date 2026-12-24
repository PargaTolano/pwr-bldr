-- Hub, program visibility and public profiles (feature 009). Additive except one DROP NOT NULL,
-- and independent of migration 0007 (account feature).

CREATE TYPE "ProgramVisibility" AS ENUM ('PRIVATE', 'PUBLIC');
CREATE TYPE "CoachingEndReason" AS ENUM ('COACH_ENDED', 'TRAINEE_ENDED', 'COACH_DELETED', 'TRAINEE_DELETED');
CREATE TYPE "CoachingRequestStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED');

ALTER TABLE "Program"
  ADD COLUMN "visibility" "ProgramVisibility" NOT NULL DEFAULT 'PRIVATE',
  ADD COLUMN "description" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "copiedByOther" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "planHash" CHAR(64),
  ADD CONSTRAINT "Program_public_has_hash" CHECK ("visibility" = 'PRIVATE' OR "planHash" IS NOT NULL);
CREATE UNIQUE INDEX "Program_published_plan_key" ON "Program"("ownerId", "planHash")
  WHERE "visibility" = 'PUBLIC' AND "deletedAt" IS NULL;
CREATE INDEX "Program_visibility_deletedAt_idx" ON "Program"("visibility", "deletedAt");
CREATE INDEX "Program_copiedFromId_idx" ON "Program"("copiedFromId");

ALTER TABLE "ProgramOneRepMax" ALTER COLUMN "value" DROP NOT NULL;

ALTER TABLE "ProgramShare"
  ADD COLUMN "endReason" "CoachingEndReason",
  ADD COLUMN "noticeDismissedAt" TIMESTAMPTZ(3);

CREATE TABLE "ProgramTag" (
  "programId" UUID NOT NULL REFERENCES "Program"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "key" TEXT NOT NULL,
  "name" TEXT NOT NULL CONSTRAINT "ProgramTag_name_length" CHECK (char_length("name") BETWEEN 1 AND 24),
  "position" INTEGER NOT NULL CONSTRAINT "ProgramTag_position_range" CHECK ("position" BETWEEN 0 AND 4),
  CONSTRAINT "ProgramTag_pkey" PRIMARY KEY ("programId", "key")
);
CREATE UNIQUE INDEX "ProgramTag_programId_position_key" ON "ProgramTag"("programId", "position");
CREATE INDEX "ProgramTag_key_idx" ON "ProgramTag"("key");

CREATE TABLE "ProgramRating" (
  "programId" UUID NOT NULL REFERENCES "Program"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "userId" UUID NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "stars" INTEGER NOT NULL CONSTRAINT "ProgramRating_stars_range" CHECK ("stars" BETWEEN 1 AND 5),
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "ProgramRating_pkey" PRIMARY KEY ("programId", "userId")
);

CREATE TABLE "CoachReview" (
  "coachId" UUID NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "traineeId" UUID NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "stars" INTEGER NOT NULL CONSTRAINT "CoachReview_stars_range" CHECK ("stars" BETWEEN 1 AND 5),
  "text" TEXT NOT NULL DEFAULT '' CONSTRAINT "CoachReview_text_length" CHECK (char_length("text") <= 500),
  "programId" UUID NOT NULL REFERENCES "Program"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMPTZ(3) NOT NULL,
  CONSTRAINT "CoachReview_pkey" PRIMARY KEY ("coachId", "traineeId"),
  CONSTRAINT "CoachReview_two_people" CHECK ("coachId" <> "traineeId")
);

CREATE TABLE "CoachingRequest" (
  "id" UUID NOT NULL,
  "coachId" UUID NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "requesterId" UUID NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "status" "CoachingRequestStatus" NOT NULL DEFAULT 'PENDING',
  "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "resolvedAt" TIMESTAMPTZ(3),
  CONSTRAINT "CoachingRequest_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "CoachingRequest_two_people" CHECK ("coachId" <> "requesterId")
);
CREATE UNIQUE INDEX "CoachingRequest_pending_key" ON "CoachingRequest"("coachId", "requesterId") WHERE "status" = 'PENDING';
CREATE INDEX "CoachingRequest_coachId_status_idx" ON "CoachingRequest"("coachId", "status");

-- Backfill 1: every existing program is private with no description and no hash (column defaults).
-- Backfill 2: a copy whose history began with another user than its source's, and that was never a
-- coached copy, was made by someone else (research R4).
UPDATE "Program" AS c SET "copiedByOther" = true
FROM "Program" AS s
WHERE c."copiedFromId" = s."id"
  AND (SELECT "ownerId" FROM "ProgramHistory" WHERE "programId" = c."id" ORDER BY "sequence" LIMIT 1)
   <> (SELECT "ownerId" FROM "ProgramHistory" WHERE "programId" = s."id" ORDER BY "sequence" LIMIT 1)
  AND NOT EXISTS (SELECT 1 FROM "ProgramShare" WHERE "programId" = c."id" AND "level" = 'TRAINEE');

-- Backfill 3: coaching that already ended raises no notice (research R8).
UPDATE "ProgramShare" SET "endReason" = 'COACH_ENDED', "noticeDismissedAt" = "revokedAt"
WHERE "level" = 'TRAINEE' AND "revokedAt" IS NOT NULL;
