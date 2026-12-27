import { prisma } from "../apps/api/src/db";
import { rehashHistory } from "../apps/api/src/modules/history/service";

try {
  const entries = await rehashHistory();
  if (entries !== null) console.log(`Recalculated the hashes of ${entries} history entries`);
} finally {
  await prisma.$disconnect();
}
