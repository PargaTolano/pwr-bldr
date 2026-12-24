import type { ProgramRole, Visibility } from "@pwr-bldr/shared";
import type { Tx } from "../../db";
import { forbidden, notFound } from "../../middleware/errorHandler";

export const PROGRAM_NOT_FOUND = "Program not found.";

/** Which roles may do what (research R2). */
export const CAN_VIEW: readonly ProgramRole[] = ["OWNER", "FULL", "VIEW_COPY", "TRAINEE", "FORMER_COACH", "VISITOR"];
export const CAN_EDIT: readonly ProgramRole[] = ["OWNER", "FULL"];
export const CAN_FEEDBACK: readonly ProgramRole[] = ["OWNER", "FULL", "TRAINEE"];
export const CAN_COPY: readonly ProgramRole[] = ["OWNER", "FULL", "VIEW_COPY"];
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
}

const isFormerCoach = async (tx: Tx, userId: string, programId: string): Promise<boolean> =>
  (await tx.programShare.count({
    where: { programId, sharedById: userId, endReason: "TRAINEE_DELETED", recipient: { deletedAt: { not: null } } },
  })) > 0;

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
      owner: { select: { email: true } },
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
  if (!role && (await isFormerCoach(tx, userId, programId))) role = "FORMER_COACH";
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
    coach: coaching ? program.owner.email : null,
    trainee: coaching ? coaching.recipient.email : null,
    traineeDeleted: role === "OWNER" && !!coaching?.recipient.deletedAt,
  };
}

export function requireRole(
  access: ProgramAccessInfo,
  roles: readonly ProgramRole[],
  message?: string,
): void {
  if (!roles.includes(access.role)) throw forbidden(message);
}
