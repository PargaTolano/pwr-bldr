import type { Cell, ProgramContent } from "@pwr-bldr/shared";

type Content = Omit<ProgramContent, "access">;

const planCell = (cell: Cell): Cell => (cell.source === "computed" ? { value: null, source: "computed" } : cell);

/**
 * A program without what only its owner and the people it is shared with may see (009 research R2):
 * no training results, no 1RMs and nothing calculated from them. One function serves what a visitor
 * receives, what another user's copy holds and what makes two published programs the same.
 */
export function toPlan<T extends Content>(content: T): T {
  return {
    ...content,
    // Both change each time the owner logs a set, so they would show when the owner trains.
    version: content.editVersion,
    updatedAt: content.createdAt,
    oneRepMaxes: content.oneRepMaxes.map((orm) => ({ ...orm, value: null, sourceWeight: null, sourceReps: null })),
    weeks: content.weeks.map((week) => ({
      ...week,
      days: week.days.map((day) => ({
        ...day,
        blocks: day.blocks.map((block) => ({
          ...block,
          exercises: block.exercises.map((exercise) => ({
            ...exercise,
            sets: exercise.sets.map((set) => ({
              ...set,
              values: Object.fromEntries(Object.entries(set.values).map(([id, cell]) => [id, planCell(cell)])),
              status: "PENDING" as const,
              failureReason: "",
              notes: "",
              performed: {},
            })),
          })),
        })),
      })),
    })),
  };
}
