import type { ProgramRole, Visibility } from "@pwr-bldr/shared";
import type { Tx } from "../../db";
import { forbidden, notFound } from "../../middleware/errorHandler";
import { publicName } from "../publicHandle";
import { formerCoachLink } from "./progressScope";

export const PROGRAM_NOT_FOUND = "Program not found.";

/** Which roles may do what (research R2). */
export const CAN_VIEW: readonly ProgramRole[] = ["OWNER", "FULL", "VIEW_COPY", "TRAINEE", "FORMER_COACH", "VISITOR"];
export const CAN_EDIT: readonly ProgramRole[] = ["OWNER", "FULL"];
export const CAN_FEEDBACK: readonly ProgramRole[] = ["OWNER", "FULL", "TRAINEE"];
export const OWNER_ONLY: readonly ProgramRole[] = ["OWNER"];

/** A private program is copied only by its owner, a public one by anyone (R-06). */
export const canCopy = (access: Pick<ProgramAccessInfo, "role" | "program">): boolean =>
  access.role === "OWNER" || access.program.visibility === "PUBLIC";

export interface ProgramAccessInfo {
  role: ProgramRole;
  program: { id: string; ownerId: string; version: number; editVersion: number; visibility: Visibility };
  coach: string | null;
  trainee: string | null;
  /** The coach must be told that the trainee's account is logically deleted (R-13). */
  traineeDeleted: boolean;
  /** The former coach's name, for a new owner who has not dismissed the notice (009 FR-035). */
  endedCoach: string | null;
}

const NAME = { displayName: true, handle: true } as const;

const formerLink = (tx: Tx, userId: string, programId: string) =>
  tx.programShare.findFirst({
    where: { programId, ...formerCoachLink(userId) },
    select: { recipient: { select: { email: true } }, sharedBy: { select: NAME } },
  });

/**
 * The name of who coached this owner, while their latest coaching link on the program ended and the notice is
 * not dismissed. A deleted trainee is told nothing (research R8).
 */
async function endedCoach(tx: Tx, userId: string, programId: string): Promise<string | null> {
  const link = await tx.programShare.findFirst({
    where: { programId, recipientId: userId, level: "TRAINEE" },
    orderBy: { createdAt: "desc" },
    select: { endReason: true, noticeDismissedAt: true, sharedBy: { select: NAME } },
  });
  if (!link?.endReason || link.endReason === "TRAINEE_DELETED" || link.noticeDismissedAt) return null;
  return publicName(link.sharedBy);
}

/**
 * The caller's role on a program. A user with no role, a deleted program and an unknown id all
 * give the same 404, so a program's existence is never revealed.
 */
export async function getProgramAccess(
  tx: Tx,
  userId: string,
  programId: string,
): Promise<ProgramAccessInfo> {
  const program = await tx.program.findFirst({
    where: { id: programId, deletedAt: null },
    select: {
      id: true,
      ownerId: true,
      version: true,
      editVersion: true,
      visibility: true,
      owner: { select: NAME },
      shares: {
        where: { revokedAt: null },
        select: { recipientId: true, level: true, recipient: { select: { email: true, deletedAt: true } } },
      },
    },
  });
  if (!program) throw notFound(PROGRAM_NOT_FOUND);

  const coaching = program.shares.find((share) => share.level === "TRAINEE");
  const own = program.shares.find((share) => share.recipientId === userId);
  let role: ProgramRole | null = program.ownerId === userId ? "OWNER" : (own?.level ?? null);
  // A coach keeps read access to the copy of a trainee whose account is deleted (R-13).
  const former = role ? null : await formerLink(tx, userId, programId);
  if (former) role = "FORMER_COACH";
  if (!role && program.visibility === "PUBLIC") role = "VISITOR";
  if (!role) throw notFound(PROGRAM_NOT_FOUND);

  return {
    role,
    program: {
      id: program.id,
      ownerId: program.ownerId,
      version: program.version,
      editVersion: program.editVersion,
      visibility: program.visibility,
    },
    coach: former ? publicName(former.sharedBy) : coaching ? publicName(program.owner) : null,
    trainee: former?.recipient.email ?? coaching?.recipient.email ?? null,
    traineeDeleted: !!former || (role === "OWNER" && !!coaching?.recipient.deletedAt),
    endedCoach: role === "OWNER" ? await endedCoach(tx, userId, programId) : null,
  };
}

export function requireRole(
  access: ProgramAccessInfo,
  roles: readonly ProgramRole[],
  message?: string,
): void {
  if (!roles.includes(access.role)) throw forbidden(message);
}
