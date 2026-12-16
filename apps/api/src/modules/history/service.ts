import { Prisma, prisma, type Tx } from "../../db";
import { historyHash } from "../../lib/hash/historyHash";
import { notFound } from "../../middleware/errorHandler";

/** Insert only: there is deliberately no way to update or delete an entry (R-08). */
export async function appendHistory(
  tx: Tx,
  programId: string,
  ownerId: string,
  snapshot: unknown,
): Promise<void> {
  const last = await tx.programHistory.findFirst({
    where: { programId },
    orderBy: { sequence: "desc" },
    select: { sequence: true, hash: true },
  });
  const prevHash = last?.hash ?? null;
  await tx.programHistory.create({
    data: {
      programId,
      ownerId,
      sequence: (last?.sequence ?? 0) + 1,
      snapshot: snapshot as Prisma.InputJsonValue,
      prevHash,
      hash: historyHash({ content: snapshot, ownerId, prevHash }),
    },
  });
}

async function assertOwned(userId: string, programId: string): Promise<void> {
  const program = await prisma.program.findFirst({
    where: { id: programId, ownerId: userId, deletedAt: null },
    select: { id: true },
  });
  if (!program) throw notFound("Program not found.");
}

export async function listHistory(userId: string, programId: string) {
  await assertOwned(userId, programId);
  return prisma.programHistory.findMany({
    where: { programId },
    orderBy: { sequence: "desc" },
    select: { sequence: true, hash: true, prevHash: true, createdAt: true },
  });
}

export async function verifyHistory(userId: string, programId: string) {
  await assertOwned(userId, programId);
  const entries = await prisma.programHistory.findMany({
    where: { programId },
    orderBy: { sequence: "asc" },
  });
  let prevHash: string | null = null;
  for (const [index, entry] of entries.entries()) {
    const expected = historyHash({ content: entry.snapshot, ownerId: entry.ownerId, prevHash });
    if (entry.sequence !== index + 1 || entry.prevHash !== prevHash || entry.hash !== expected) {
      return { valid: false, entries: entries.length, firstInvalidSequence: entry.sequence };
    }
    prevHash = entry.hash;
  }
  return { valid: true, entries: entries.length };
}
