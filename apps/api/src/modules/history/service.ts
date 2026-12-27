import { createHash } from "node:crypto";
import { Prisma, prisma, type ProgramHistory, type Tx } from "../../db";
import { canonicalJson } from "../../lib/hash/canonicalJson";
import { historyHash } from "../../lib/hash/historyHash";
import { getProgramAccess, OWNER_ONLY, requireRole } from "../../lib/access/programAccess";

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
      hash: historyHash({ programId, content: snapshot, ownerId, prevHash }),
    },
  });
}

async function assertOwned(userId: string, programId: string): Promise<void> {
  requireRole(await getProgramAccess(prisma, userId, programId), OWNER_ONLY);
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
  const invalid = firstInvalid(entries, historyHash);
  if (invalid) return { valid: false, entries: entries.length, firstInvalidSequence: invalid.sequence };
  return { valid: true, entries: entries.length };
}

type HashInput = Parameters<typeof historyHash>[0];

const hashInput = (entry: ProgramHistory, prevHash: string | null): HashInput => ({
  programId: entry.programId,
  content: entry.snapshot,
  ownerId: entry.ownerId,
  prevHash,
});

/** The first entry, in order, that breaks the chain. */
function firstInvalid(entries: ProgramHistory[], hashOf: (input: HashInput) => string) {
  let prevHash: string | null = null;
  for (const [index, entry] of entries.entries()) {
    const expected = hashOf(hashInput(entry, prevHash));
    if (entry.sequence !== index + 1 || entry.prevHash !== prevHash || entry.hash !== expected) return entry;
    prevHash = entry.hash;
  }
  return null;
}

/** How entries were hashed before migration 0009, without the program's id. */
const oldHash = ({ content, ownerId, prevHash }: HashInput) =>
  createHash("sha256").update(canonicalJson({ content, ownerId, prevHash })).digest("hex");

const REHASH_STEP = "rehash-history";

/**
 * Recalculates every history hash with the program's id, once: the only exception to "insert only"
 * (R-08, 009 research R18). An altered history stops it with nothing changed. Returns the number of
 * entries, or null if it ran before.
 */
export async function rehashHistory(): Promise<number | null> {
  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`LOCK TABLE "ProgramHistory" IN EXCLUSIVE MODE`;
      if (await tx.upgradeStep.findUnique({ where: { name: REHASH_STEP } })) return null;
      // Deleted programs included.
      const programs = await tx.programHistory.groupBy({ by: ["programId"] });
      let count = 0;
      for (const { programId } of programs) {
        const entries = await tx.programHistory.findMany({ where: { programId }, orderBy: { sequence: "asc" } });
        const invalid = firstInvalid(entries, oldHash);
        if (invalid) {
          throw new Error(
            `The history of program ${programId} was altered at entry ${invalid.sequence}. No history hash was changed.`,
          );
        }
        let prevHash: string | null = null;
        for (const entry of entries) {
          const hash = historyHash(hashInput(entry, prevHash));
          await tx.programHistory.update({ where: { id: entry.id }, data: { hash, prevHash } });
          prevHash = hash;
        }
        count += entries.length;
      }
      await tx.upgradeStep.create({ data: { name: REHASH_STEP } });
      return count;
    },
    { timeout: 600_000 },
  );
}
