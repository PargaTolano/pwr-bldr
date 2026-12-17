-- CreateEnum
CREATE TYPE "ShareLevel" AS ENUM ('FULL', 'VIEW_COPY', 'TRAINEE');

-- CreateEnum
CREATE TYPE "SetStatus" AS ENUM ('PENDING', 'COMPLETED', 'ATTEMPTED');

-- AlterTable
ALTER TABLE "Program" ADD COLUMN     "copiedFromId" UUID,
ADD COLUMN     "editVersion" INTEGER NOT NULL DEFAULT 1;

-- AlterTable
ALTER TABLE "Column" ADD COLUMN     "feedbackable" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "ExerciseSet" ADD COLUMN     "feedbackMeta" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "notes" TEXT NOT NULL DEFAULT '',
ADD COLUMN     "performed" JSONB NOT NULL DEFAULT '{}',
ADD COLUMN     "status" "SetStatus" NOT NULL DEFAULT 'PENDING';

-- CreateTable
CREATE TABLE "ProgramShare" (
    "id" UUID NOT NULL,
    "programId" UUID NOT NULL,
    "recipientId" UUID NOT NULL,
    "sharedById" UUID NOT NULL,
    "level" "ShareLevel" NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMPTZ(3),

    CONSTRAINT "ProgramShare_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "ProgramShare_recipientId_revokedAt_idx" ON "ProgramShare"("recipientId", "revokedAt");

-- CreateIndex
CREATE INDEX "ProgramShare_programId_idx" ON "ProgramShare"("programId");

-- AddForeignKey
ALTER TABLE "Program" ADD CONSTRAINT "Program_copiedFromId_fkey" FOREIGN KEY ("copiedFromId") REFERENCES "Program"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgramShare" ADD CONSTRAINT "ProgramShare_programId_fkey" FOREIGN KEY ("programId") REFERENCES "Program"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgramShare" ADD CONSTRAINT "ProgramShare_recipientId_fkey" FOREIGN KEY ("recipientId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgramShare" ADD CONSTRAINT "ProgramShare_sharedById_fkey" FOREIGN KEY ("sharedById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Existing programs: drafts are checked against editVersion from now on.
UPDATE "Program" SET "editVersion" = "version";

-- One active share per program and recipient (R-16). Revoked shares are kept (R-10).
CREATE UNIQUE INDEX "ProgramShare_active_key" ON "ProgramShare"("programId", "recipientId") WHERE "revokedAt" IS NULL;
