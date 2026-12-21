-- 007 research R1, R3: when each set was performed. Null while Pending. Existing Completed and
-- Attempted sets are filled from history by prisma/backfillPerformedAt.ts, which runs at start-up.

ALTER TABLE "ExerciseSet" ADD COLUMN "performedAt" TIMESTAMPTZ(3);

CREATE INDEX "ExerciseSet_blockExerciseId_performedAt_idx" ON "ExerciseSet"("blockExerciseId", "performedAt");
