-- Feature 008: Supabase Auth, profiles and two-factor removal. Sessions move to Auth.

CREATE TYPE "SignInMethod" AS ENUM ('EMAIL', 'GOOGLE');

ALTER TABLE "User"
  ALTER COLUMN "passwordHash" DROP NOT NULL,
  ADD COLUMN "authLinkedAt" TIMESTAMPTZ(3),
  ADD COLUMN "phone" TEXT,
  ADD COLUMN "handle" TEXT,
  ADD COLUMN "handleChangedAt" TIMESTAMPTZ(3),
  ADD COLUMN "displayName" VARCHAR(50),
  ADD COLUMN "bio" VARCHAR(160),
  ADD COLUMN "picture" TEXT,
  ADD COLUMN "showReviews" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "featurePrograms" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "acceptTrainees" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "primaryMethod" "SignInMethod" NOT NULL DEFAULT 'EMAIL',
  ADD COLUMN "hasPassword" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "passwordChangedAt" TIMESTAMPTZ(3),
  ADD COLUMN "googleSub" TEXT;

-- First handle: the email before the last "@". The oldest user of each name keeps it as it is...
UPDATE "User" u SET "handle" = b.base
FROM (
  SELECT "id", base, row_number() OVER (PARTITION BY lower(base) ORDER BY "createdAt", "id") AS n
  FROM (SELECT "id", "createdAt", regexp_replace("email", '@[^@]*$', '') AS base FROM "User") s
) b
WHERE u."id" = b."id" AND b.n = 1;

-- ...and the others take the lowest free number. Every name from an email is taken by now, so a
-- number never lands on one that another user gets from their own email.
DO $$
DECLARE
  r record;
  n int;
BEGIN
  FOR r IN
    SELECT "id", regexp_replace("email", '@[^@]*$', '') AS base
    FROM "User" WHERE "handle" IS NULL ORDER BY "createdAt", "id"
  LOOP
    n := 2;
    WHILE EXISTS (SELECT 1 FROM "User" WHERE lower("handle") = lower(r.base || n)) LOOP
      n := n + 1;
    END LOOP;
    UPDATE "User" SET "handle" = r.base || n WHERE "id" = r."id";
  END LOOP;
END $$;

ALTER TABLE "User" ALTER COLUMN "handle" SET NOT NULL;
CREATE UNIQUE INDEX "User_handle_lower_key" ON "User" (lower("handle"));
CREATE UNIQUE INDEX "User_phone_key" ON "User" ("phone");
CREATE UNIQUE INDEX "User_googleSub_key" ON "User" ("googleSub");

ALTER TABLE "Program" ADD COLUMN "readOnlyCoachId" UUID;
CREATE INDEX "Program_readOnlyCoachId_idx" ON "Program" ("readOnlyCoachId");
ALTER TABLE "Program" ADD CONSTRAINT "Program_readOnlyCoachId_fkey"
  FOREIGN KEY ("readOnlyCoachId") REFERENCES "User" ("id") ON DELETE SET NULL ON UPDATE CASCADE;

CREATE TABLE "TwoFactorRemoval" (
  "id" UUID NOT NULL,
  "userId" UUID NOT NULL,
  "confirmTokenHash" CHAR(64) NOT NULL,
  "confirmExpiresAt" TIMESTAMPTZ(3) NOT NULL,
  "confirmedAt" TIMESTAMPTZ(3),
  "removeAt" TIMESTAMPTZ(3),
  "cancelTokenHash" CHAR(64),
  "cancelledAt" TIMESTAMPTZ(3),
  "completedAt" TIMESTAMPTZ(3),
  CONSTRAINT "TwoFactorRemoval_pkey" PRIMARY KEY ("id"),
  CONSTRAINT "TwoFactorRemoval_userId_fkey"
    FOREIGN KEY ("userId") REFERENCES "User" ("id") ON DELETE RESTRICT ON UPDATE CASCADE
);
CREATE UNIQUE INDEX "TwoFactorRemoval_confirmTokenHash_key" ON "TwoFactorRemoval" ("confirmTokenHash");
CREATE UNIQUE INDEX "TwoFactorRemoval_cancelTokenHash_key" ON "TwoFactorRemoval" ("cancelTokenHash");
CREATE INDEX "TwoFactorRemoval_userId_idx" ON "TwoFactorRemoval" ("userId");
-- One pending removal per user.
CREATE UNIQUE INDEX "TwoFactorRemoval_pending_key" ON "TwoFactorRemoval" ("userId")
  WHERE "confirmedAt" IS NOT NULL AND "cancelledAt" IS NULL AND "completedAt" IS NULL;

DROP TABLE "session";
