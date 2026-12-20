import { z } from "zod";

export const unitSystem = z.enum(["IMPERIAL", "METRIC"]);
export const dayLabeling = z.enum(["NUMBERED", "WEEKDAYS"]);
export const programName = z
  .string()
  .trim()
  .min(1, "Enter a program name.")
  .max(100, "Use at most 100 characters.");

export const createProgramInput = z.object({
  name: programName,
  unitSystem,
  dayLabeling: dayLabeling.optional(),
});

export type UnitSystem = z.infer<typeof unitSystem>;
export type DayLabeling = z.infer<typeof dayLabeling>;
export type CreateProgramInput = z.infer<typeof createProgramInput>;

export type ProgramRelation = "OWNED" | "COACHED" | "SHARED";

export interface ProgramListItem {
  id: string;
  name: string;
  unitSystem: UnitSystem;
  relation: ProgramRelation;
  /** The caller's share level; null unless the relation is SHARED. */
  level: "FULL" | "VIEW_COPY" | "TRAINEE" | null;
  trainee: string | null;
  coach: string | null;
  updatedAt: string;
}

/** Suffix every copy of a program gets (programs-ux FR-015b, data-model §1). */
export const COPY_SUFFIX = " (copy)";

/**
 * The name of a copy made by "Duplicate" or "Copy to my programs": the source name plus " (copy)".
 * A name too long to hold the suffix is cut so the result stays within the 100-character limit.
 */
export function copyName(name: string): string {
  const room = 100 - COPY_SUFFIX.length;
  const base = name.length > room ? name.slice(0, room).trimEnd() : name;
  return `${base}${COPY_SUFFIX}`;
}
