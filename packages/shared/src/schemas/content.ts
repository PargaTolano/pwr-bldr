import { z } from "zod";
import { cellError, cellSchema, columnType } from "./cell";
import {
  dayLabeling,
  description,
  programName,
  tagKey,
  tagName,
  unitSystem,
  type Visibility,
  visibilitySchema,
} from "./program";
import { type ProgramRole, setNotes, setStatus } from "./share";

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
  /** Trainees may record performed values in this column (FR-008a). Missing means false. */
  feedbackable: z.boolean().optional(),
});

export const setSchema = z.object({
  id: id.optional(),
  values: z.record(z.string(), cellSchema),
  /** Feedback (FR-023 to FR-027). Missing means Pending, no notes, no performed values. */
  status: setStatus.optional(),
  /** Why an attempted set was not completed (004 FR-023). Missing means empty. */
  failureReason: setNotes.optional(),
  /** Trainee notes on any set (004 FR-020). Missing means empty. */
  notes: setNotes.optional(),
  performed: z.record(z.string(), z.number()).optional(),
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
  columns: z.array(columnSchema).max(8),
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
  /** Null: the lift is listed without a 1RM, as in a copy of another user's program. */
  value: z.number().positive("The 1RM must be above 0.").max(999_999.9).nullable(),
  sourceWeight: z.number().positive().max(100_000).nullish(),
  sourceReps: z.number().int().min(1).max(20).nullish(),
});

const programShape = z.object({
  name: programName,
  unitSystem,
  dayLabeling,
  /** Missing on a save means unchanged. */
  description: description.optional(),
  tags: z.array(tagName).max(5, "Use at most 5 tags.").optional(),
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

  const tags = new Set<string>();
  program.tags?.forEach((tag, i) => {
    if (tags.has(tagKey(tag))) add(["tags", i], "This tag is already added.");
    tags.add(tagKey(tag));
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
      for (const [columnId, value] of Object.entries(set.performed ?? {})) {
        const performedPath = [...exercisePath, "sets", s, "performed", columnId];
        const column = block.columns.find((other) => other.clientId === columnId);
        if (!column) {
          add(performedPath, "Unknown column.");
          continue;
        }
        const message = performedError(column.type, value);
        if (message) add(performedPath, message);
      }
    });
  });
}

/** Performed values are always typed, so they follow the rules of a typed cell (research R6). */
export const performedError = (type: Column["type"], value: number): string | null =>
  cellError(type, { value, source: "manual" });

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
  // Lifts listed without a 1RM: their weights stay empty until one is entered (009 FR-030).
  const emptyMax = new Set(program.oneRepMaxes.filter((o) => o.value === null).map((o) => o.exerciseId));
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
            if (weight && has(percentage) && emptyMax.has(exercise.exerciseId)) return;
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
  /** The editVersion the draft started from (research R3). */
  baseVersion: z.number().int().min(1),
  /** The version the draft was loaded at: decides which stored feedback is newer (research R5). */
  version: z.number().int().min(1).optional(),
  /** Only the owner sends it. Missing means unchanged. */
  visibility: visibilitySchema.optional(),
  /**
   * Feedback fields the draft changed, as `feedbackKey(setId, field)`. Other feedback fields of
   * stored sets keep their stored value on save (FR-029a).
   */
  feedbackChanges: z.array(z.string().max(100)).max(50_000).optional(),
  program: programStructureSchema,
});

export type SaveProgramInput = z.infer<typeof saveProgramInput>;

/** A feedback field of a set: `status`, `notes` or `performed.<columnId>`. */
export const feedbackKey = (setId: string, field: string) => `${setId}:${field}`;

/** The feedback fields a set has, for comparing and merging. */
export function feedbackFields(set: ExerciseSet): Record<string, unknown> {
  const fields: Record<string, unknown> = {
    status: set.status ?? "PENDING",
    failureReason: set.failureReason ?? "",
    notes: set.notes ?? "",
  };
  for (const [columnId, value] of Object.entries(set.performed ?? {})) {
    fields[`performed.${columnId}`] = value;
  }
  return fields;
}

export interface ProgramAccess {
  role: ProgramRole;
  /** The coach's display name, or their handle without one; never an email (009 FR-035a). */
  coach: string | null;
  trainee: string | null;
  /** Set for the coach when the trainee's account is logically deleted (R-13). */
  traineeDeleted?: boolean;
  /** The owner, or anyone while the program is public (R-06). */
  canCopy?: boolean;
  /** Set for the new owner after coaching ended, until dismissed. */
  coachingEnded?: { coach: string } | null;
}

/** Sent for public programs, and to the owner. */
export interface ProgramStats {
  average: number | null;
  ratings: number;
  copies: number;
  myRating: number | null;
}

export type ProgramContent = Program & {
  id: string;
  version: number;
  editVersion: number;
  access: ProgramAccess;
  visibility?: Visibility;
  stats?: ProgramStats | null;
  createdAt: string;
  updatedAt: string;
};
