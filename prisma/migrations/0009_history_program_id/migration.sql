-- Data steps of an upgrade that must run only once (feature 009, FR-013b). The first one,
-- prisma/rehashHistory.ts, recalculates the history hashes with the program's id.
CREATE TABLE "UpgradeStep" (
  "name" TEXT NOT NULL,
  "completedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "UpgradeStep_pkey" PRIMARY KEY ("name")
);
