CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- CreateSchema
CREATE SCHEMA IF NOT EXISTS "public";

-- CreateEnum
CREATE TYPE "UnitSystem" AS ENUM ('IMPERIAL', 'METRIC');

-- CreateEnum
CREATE TYPE "DayLabeling" AS ENUM ('NUMBERED', 'WEEKDAYS');

-- CreateEnum
CREATE TYPE "DayType" AS ENUM ('TRAINING', 'REST');

-- CreateEnum
CREATE TYPE "Weekday" AS ENUM ('MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN');

-- CreateEnum
CREATE TYPE "ColumnType" AS ENUM ('EXERCISE', 'SETS', 'REPS', 'WEIGHT', 'PERCENTAGE', 'RPE', 'RIR');

-- CreateTable
CREATE TABLE "User" (
    "id" UUID NOT NULL,
    "email" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,
    "deletedAt" TIMESTAMPTZ(3),

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Program" (
    "id" UUID NOT NULL,
    "ownerId" UUID NOT NULL,
    "name" TEXT NOT NULL,
    "unitSystem" "UnitSystem" NOT NULL,
    "dayLabeling" "DayLabeling" NOT NULL DEFAULT 'NUMBERED',
    "version" INTEGER NOT NULL DEFAULT 1,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "deletedAt" TIMESTAMPTZ(3),

    CONSTRAINT "Program_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Week" (
    "id" UUID NOT NULL,
    "programId" UUID NOT NULL,
    "position" INTEGER NOT NULL,

    CONSTRAINT "Week_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Day" (
    "id" UUID NOT NULL,
    "weekId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "type" "DayType" NOT NULL,
    "weekday" "Weekday",

    CONSTRAINT "Day_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Block" (
    "id" UUID NOT NULL,
    "dayId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "title" TEXT NOT NULL,
    "description" TEXT,
    "notes" TEXT NOT NULL DEFAULT '',

    CONSTRAINT "Block_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Column" (
    "id" UUID NOT NULL,
    "blockId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "name" TEXT NOT NULL,
    "type" "ColumnType" NOT NULL,
    "boundPercentageColumnId" UUID,

    CONSTRAINT "Column_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Row" (
    "id" UUID NOT NULL,
    "blockId" UUID NOT NULL,
    "position" INTEGER NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "values" JSONB NOT NULL,

    CONSTRAINT "Row_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "Exercise" (
    "id" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "instructions" TEXT[],
    "images" TEXT[],
    "equipment" TEXT,
    "category" TEXT,
    "level" TEXT,
    "force" TEXT,
    "mechanic" TEXT,
    "primaryMuscles" TEXT[],
    "secondaryMuscles" TEXT[],

    CONSTRAINT "Exercise_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProgramOneRepMax" (
    "id" UUID NOT NULL,
    "programId" UUID NOT NULL,
    "exerciseId" TEXT NOT NULL,
    "value" DECIMAL(7,1) NOT NULL,
    "sourceWeight" DECIMAL(8,2),
    "sourceReps" INTEGER,

    CONSTRAINT "ProgramOneRepMax_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "ProgramHistory" (
    "id" UUID NOT NULL,
    "programId" UUID NOT NULL,
    "sequence" INTEGER NOT NULL,
    "ownerId" UUID NOT NULL,
    "snapshot" JSONB NOT NULL,
    "prevHash" CHAR(64),
    "hash" CHAR(64) NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "ProgramHistory_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "session" (
    "sid" VARCHAR NOT NULL,
    "sess" JSON NOT NULL,
    "expire" TIMESTAMP(6) NOT NULL,

    CONSTRAINT "session_pkey" PRIMARY KEY ("sid")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_email_key" ON "User"("email");

-- CreateIndex
CREATE INDEX "Program_ownerId_updatedAt_idx" ON "Program"("ownerId", "updatedAt");

-- CreateIndex
CREATE UNIQUE INDEX "Week_programId_position_key" ON "Week"("programId", "position");

-- CreateIndex
CREATE UNIQUE INDEX "Day_weekId_position_key" ON "Day"("weekId", "position");

-- CreateIndex
CREATE INDEX "Block_dayId_idx" ON "Block"("dayId");

-- CreateIndex
CREATE INDEX "Column_blockId_idx" ON "Column"("blockId");

-- CreateIndex
CREATE UNIQUE INDEX "Row_blockId_exerciseId_key" ON "Row"("blockId", "exerciseId");

-- CreateIndex
CREATE INDEX "Exercise_name_idx" ON "Exercise" USING GIN ("name" gin_trgm_ops);

-- CreateIndex
CREATE UNIQUE INDEX "ProgramOneRepMax_programId_exerciseId_key" ON "ProgramOneRepMax"("programId", "exerciseId");

-- CreateIndex
CREATE UNIQUE INDEX "ProgramHistory_hash_key" ON "ProgramHistory"("hash");

-- CreateIndex
CREATE UNIQUE INDEX "ProgramHistory_programId_sequence_key" ON "ProgramHistory"("programId", "sequence");

-- CreateIndex
CREATE INDEX "IDX_session_expire" ON "session"("expire");

-- AddForeignKey
ALTER TABLE "Program" ADD CONSTRAINT "Program_ownerId_fkey" FOREIGN KEY ("ownerId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Week" ADD CONSTRAINT "Week_programId_fkey" FOREIGN KEY ("programId") REFERENCES "Program"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Day" ADD CONSTRAINT "Day_weekId_fkey" FOREIGN KEY ("weekId") REFERENCES "Week"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Block" ADD CONSTRAINT "Block_dayId_fkey" FOREIGN KEY ("dayId") REFERENCES "Day"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Column" ADD CONSTRAINT "Column_blockId_fkey" FOREIGN KEY ("blockId") REFERENCES "Block"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Column" ADD CONSTRAINT "Column_boundPercentageColumnId_fkey" FOREIGN KEY ("boundPercentageColumnId") REFERENCES "Column"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Row" ADD CONSTRAINT "Row_blockId_fkey" FOREIGN KEY ("blockId") REFERENCES "Block"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Row" ADD CONSTRAINT "Row_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgramOneRepMax" ADD CONSTRAINT "ProgramOneRepMax_programId_fkey" FOREIGN KEY ("programId") REFERENCES "Program"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgramOneRepMax" ADD CONSTRAINT "ProgramOneRepMax_exerciseId_fkey" FOREIGN KEY ("exerciseId") REFERENCES "Exercise"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ProgramHistory" ADD CONSTRAINT "ProgramHistory_programId_fkey" FOREIGN KEY ("programId") REFERENCES "Program"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

