import { z } from "zod";
import { cellError, cellSchema, columnType } from "./cell";
import { dayLabeling, programName, unitSystem } from "./program";

export const WEEKDAYS = ["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"] as const;
export const weekday = z.enum(WEEKDAYS);
export type Weekday = z.infer<typeof weekday>;
export const dayType = z.enum(["TRAINING", "REST"]);
export type DayType = z.infer<typeof dayType>;

const id = z.uuid();

export const columnSchema = z.object({
  clientId: id,
  name: z.string().trim().min(1, "Name the column.").max(50, "Use at most 50 characters."),
  type: columnType,
});

export const setSchema = z.object({
  id: id.optional(),
  values: z.record(z.string(), cellSchema),
});

export const blockExerciseSchema = z.object({
  id: id.optional(),
  exerciseId: z.uuid("Choose an exercise."),
  /** Display only: filled by the server, ignored on save. */
  exerciseName: z.string().optional(),
  sets: z.array(setSchema).max(100, "Use at most 100 sets."),
});

export const blockSchema = z.object({
  id: id.optional(),
  title: z.string().trim().min(1, "Enter a title.").max(100, "Use at most 100 characters."),
  description: z.string().max(1000, "Use at most 1000 characters.").nullish(),
  notes: z.string().max(5000, "Use at most 5000 characters.").default(""),
  columns: z.array(columnSchema).max(5),
  exercises: z.array(blockExerciseSchema).max(100),
});

export const daySchema = z.object({
  id: id.optional(),
  type: dayType,
  weekday: weekday.nullish(),
  blocks: z.array(blockSchema).max(20),
});

export const weekSchema = z.object({
  id: id.optional(),
  days: z.array(daySchema).max(31),
});

export const oneRepMaxSchema = z.object({
  exerciseId: z.uuid(),
  exerciseName: z.string().optional(),
  value: z.number().positive("The 1RM must be above 0.").max(999_999.9),
  sourceWeight: z.number().positive().max(100_000).nullish(),
  sourceReps: z.number().int().min(1).max(20).nullish(),
});

const programShape = z.object({
  name: programName,
  unitSystem,
  dayLabeling,
  oneRepMaxes: z.array(oneRepMaxSchema).max(500).default([]),
  weeks: z.array(weekSchema).max(104),
});

export type Program = z.infer<typeof programShape>;
export type Week = z.infer<typeof weekSchema>;
export type Day = z.infer<typeof daySchema>;
export type Block = z.infer<typeof blockSchema>;
export type Column = z.infer<typeof columnSchema>;
export type ExerciseSet = z.infer<typeof setSchema>;
export type BlockExercise = z.infer<typeof blockExerciseSchema>;
export type OneRepMax = z.infer<typeof oneRepMaxSchema>;

export interface Issue {
  path: (string | number)[];
  message: string;
}

/** Cross-field rules that do not depend on calculated values. */
export function structureIssues(program: Program): Issue[] {
  const issues: Issue[] = [];
  const add = (path: (string | number)[], message: string) => issues.push({ path, message });

  const maxSeen = new Set<string>();
  program.oneRepMaxes.forEach((orm, i) => {
    if (maxSeen.has(orm.exerciseId)) {
      add(["oneRepMaxes", i, "exerciseId"], "This exercise already has a 1RM.");
    }
    maxSeen.add(orm.exerciseId);
  });

  program.weeks.forEach((week, w) => {
    let previous = -1;
    week.days.forEach((day, d) => {
      const dayPath = ["weeks", w, "days", d];
      if (day.type === "REST" && day.blocks.length > 0) {
        add([...dayPath, "blocks"], "A rest day cannot have blocks.");
      }
      if (program.dayLabeling === "WEEKDAYS") {
        const index = day.weekday ? WEEKDAYS.indexOf(day.weekday) : -1;
        if (index < 0) add([...dayPath, "weekday"], "Choose a weekday.");
        else if (index <= previous) {
          add([...dayPath, "weekday"], "Weekdays must increase within the week.");
        }
        previous = Math.max(previous, index);
      } else if (day.weekday) {
        add([...dayPath, "weekday"], "Numbered days do not use weekdays.");
      }
      day.blocks.forEach((block, b) => blockIssues(block, [...dayPath, "blocks", b], add));
    });
  });
  return issues;
}

function blockIssues(
  block: Block,
  path: (string | number)[],
  add: (path: (string | number)[], message: string) => void,
) {
  const names = new Set<string>();
  const types = new Set<string>();
  block.columns.forEach((column, c) => {
    const columnPath = [...path, "columns", c];
    const name = column.name.trim().toLowerCase();
    if (names.has(name)) add([...columnPath, "name"], "Column names must be unique in the block.");
    names.add(name);
    if (types.has(column.type)) {
      add([...columnPath, "type"], "A block can have only one column of each type.");
    }
    types.add(column.type);
  });
  const exercises = new Set<string>();
  block.exercises.forEach((exercise, e) => {
    const exercisePath = [...path, "exercises", e];
    if (exercises.has(exercise.exerciseId)) {
      add([...exercisePath, "exerciseId"], "This exercise is already in this block.");
    }
    exercises.add(exercise.exerciseId);
    exercise.sets.forEach((set, s) => {
      for (const [columnId, cell] of Object.entries(set.values)) {
        const valuePath = [...exercisePath, "sets", s, "values", columnId];
        const column = block.columns.find((other) => other.clientId === columnId);
        if (!column) {
          add(valuePath, "Unknown column.");
          continue;
        }
        const message = cellError(column.type, cell);
        if (message) add(valuePath, message);
      }
    });
  });
}

/**
 * Which of a set's linked values was typed, and so decides the other (FR-024, FR-025). When both
 * were typed, in data saved before they were linked, the percentage wins (FR-027).
 */
export function linkAnchor(block: Block, set: ExerciseSet): "weight" | "percentage" | "none" {
  const weight = block.columns.find((c) => c.type === "WEIGHT");
  const percentage = block.columns.find((c) => c.type === "PERCENTAGE");
  if (!weight || !percentage) return "none";
  const typed = (columnId: string) => {
    const cell = set.values[columnId];
    return cell?.source !== "computed" && typeof cell?.value === "number";
  };
  if (typed(percentage.clientId)) return "percentage";
  return typed(weight.clientId) ? "weight" : "none";
}

/** A set with a percentage or RIR needs a weight. Checked after calculations run. */
export function weightIssues(program: Program): Issue[] {
  const issues: Issue[] = [];
  program.weeks.forEach((week, w) =>
    week.days.forEach((day, d) =>
      day.blocks.forEach((block, b) => {
        const byType = (type: string) => block.columns.find((c) => c.type === type)?.clientId;
        const percentage = byType("PERCENTAGE");
        const rir = byType("RIR");
        const weight = byType("WEIGHT");
        block.exercises.forEach((exercise, e) => {
          exercise.sets.forEach((set, s) => {
            const has = (columnId?: string) =>
              columnId !== undefined && typeof set.values[columnId]?.value === "number";
            if ((has(percentage) || has(rir)) && !has(weight)) {
              const missing = weight ? set.values[weight]?.missingOneRepMax : false;
              issues.push({
                path: [
                  "weeks", w, "days", d, "blocks", b,
                  "exercises", e, "sets", s, "values", weight ?? "weight",
                ],
                message: missing
                  ? "Set a 1RM for this exercise."
                  : weight
                    ? "Weight is required."
                    : "Add a weight column: weight is required.",
              });
            }
          });
        });
      }),
    ),
  );
  return issues;
}

const addIssues = (issues: Issue[], ctx: z.RefinementCtx) => {
  for (const issue of issues) {
    ctx.addIssue({ code: "custom", path: issue.path, message: issue.message });
  }
};

/** Everything except the weight rule: the server validates this before calculating. */
export const programStructureSchema = programShape.superRefine((program, ctx) =>
  addIssues(structureIssues(program), ctx),
);

export const programContentSchema = programShape.superRefine((program, ctx) =>
  addIssues([...structureIssues(program), ...weightIssues(program)], ctx),
);

export const saveProgramInput = z.object({
  baseVersion: z.number().int().min(1),
  program: programStructureSchema,
});

export type SaveProgramInput = z.infer<typeof saveProgramInput>;

export type ProgramContent = Program & {
  id: string;
  version: number;
  createdAt: string;
  updatedAt: string;
};
