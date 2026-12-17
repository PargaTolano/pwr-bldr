-- Weight and percentage are linked whenever a block has both, so the binding is gone.
ALTER TABLE "Column" DROP CONSTRAINT "Column_boundPercentageColumnId_fkey";
ALTER TABLE "Column" DROP COLUMN "boundPercentageColumnId";
