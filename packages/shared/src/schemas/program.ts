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

export interface ProgramListItem {
  id: string;
  name: string;
  unitSystem: UnitSystem;
  trainee: null;
  coach: null;
  updatedAt: string;
}

export const weightUnit = (system: UnitSystem): "kg" | "lbs" => (system === "METRIC" ? "kg" : "lbs");
