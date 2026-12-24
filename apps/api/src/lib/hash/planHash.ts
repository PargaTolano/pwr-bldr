import { createHash } from "node:crypto";
import type { ProgramContent } from "@pwr-bldr/shared";
import { toPlan } from "../access/planView";
import { canonicalJson } from "./canonicalJson";

/**
 * What makes two published programs of one owner identical (R-17, 009 research R5): the plan, without
 * ids, so that copies and duplicates match. Cells are keyed by their column's position.
 */
export function planHash(content: Omit<ProgramContent, "access">, ownerId: string): string {
  const plan = toPlan(content);
  const identity = {
    ownerId,
    name: plan.name,
    unitSystem: plan.unitSystem,
    dayLabeling: plan.dayLabeling,
    weeks: plan.weeks.map((week) =>
      week.days.map((day) => ({
        type: day.type,
        weekday: day.weekday ?? null,
        blocks: day.blocks.map((block) => ({
          title: block.title,
          description: block.description || null,
          notes: block.notes,
          columns: block.columns.map((c) => ({ name: c.name, type: c.type, feedbackable: c.feedbackable ?? false })),
          exercises: block.exercises.map((exercise) => ({
            exerciseId: exercise.exerciseId,
            sets: exercise.sets.map((set) =>
              block.columns.map((column) => {
                const cell = set.values[column.clientId];
                return cell?.source === "computed" ? "computed" : (cell?.value ?? null);
              }),
            ),
          })),
        })),
      })),
    ),
  };
  return createHash("sha256").update(canonicalJson(identity)).digest("hex");
}
