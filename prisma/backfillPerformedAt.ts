import { prisma } from "../apps/api/src/db";
import { backfillPerformedAt } from "../apps/api/src/modules/programs/service";

try {
  console.log(`Dated the performed sets of ${await backfillPerformedAt()} sets from history`);
} finally {
  await prisma.$disconnect();
}
