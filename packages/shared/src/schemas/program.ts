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

export const weightUnit = (system: UnitSystem): "kg" | "lbs" => (system === "METRIC" ? "kg" : "lbs");
