import type { Tx } from "../../db";

const DAY = 86_400_000;
/** From here on a trainee may review their coach (009 FR-059). */
export const REVIEW_AFTER_DAYS = 28;

export interface Coached {
  /** Whole periods of 24 hours, together (009 research R14). */
  days: number;
  /** The program of the latest coaching. */
  programId: string;
}

/** The time covered by the periods: what overlaps counts once. */
export function coveredMs(periods: { from: number; to: number }[]): number {
  let [total, end] = [0, -Infinity];
  for (const { from, to } of [...periods].sort((a, b) => a.from - b.from)) {
    total += Math.max(0, to - Math.max(from, end));
    end = Math.max(end, to);
  }
  return total;
}

/** How long this coach has coached each of these people, now or before. Who never was is left out. */
export async function coachedTime(
  db: Pick<Tx, "programShare">,
  coachId: string,
  traineeIds: string[],
): Promise<Map<string, Coached>> {
  const links = await db.programShare.findMany({
    where: { sharedById: coachId, recipientId: { in: traineeIds }, level: "TRAINEE" },
    orderBy: { createdAt: "desc" },
    select: { recipientId: true, programId: true, createdAt: true, revokedAt: true },
  });
  const now = Date.now();
  const out = new Map<string, Coached>();
  for (const id of new Set(links.map((link) => link.recipientId))) {
    const own = links.filter((link) => link.recipientId === id);
    const periods = own.map((link) => ({ from: link.createdAt.getTime(), to: link.revokedAt?.getTime() ?? now }));
    out.set(id, { days: Math.floor(coveredMs(periods) / DAY), programId: own[0]!.programId });
  }
  return out;
}
