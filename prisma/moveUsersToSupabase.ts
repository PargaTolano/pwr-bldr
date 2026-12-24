// Moves every user to Supabase Auth (008 research R13). Runs at each start and does nothing once
// everyone is moved. It exits 0 when some users fail, so the app still opens for the others.
import { prisma } from "../apps/api/src/db";
import { moveUsers } from "../apps/api/src/modules/users/service";

try {
  const { moved, linked, failed } = await moveUsers();
  console.log(`Moved ${moved}, already linked ${linked}, failed ${failed.length}`);
  for (const { id, reason } of failed) console.log(`  not moved: ${id}: ${reason}`);
} finally {
  await prisma.$disconnect();
}
