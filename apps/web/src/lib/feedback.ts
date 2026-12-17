import { type ExerciseSet, feedbackFields, feedbackKey, type Program } from "@pwr-bldr/shared";

const allSets = (program: Program): ExerciseSet[] =>
  program.weeks.flatMap((w) => w.days.flatMap((d) => d.blocks.flatMap((b) => b.exercises.flatMap((e) => e.sets))));

/**
 * The feedback fields a draft changed on sets that were already saved. The server keeps every
 * other stored feedback value, so a trainee's results recorded meanwhile are not lost (FR-029a).
 */
export function changedFeedback(saved: Program, draft: Program): string[] {
  const before = new Map(allSets(saved).flatMap((set) => (set.id ? [[set.id, feedbackFields(set)] as const] : [])));
  const keys: string[] = [];
  for (const set of allSets(draft)) {
    const old = set.id ? before.get(set.id) : undefined;
    if (!old || !set.id) continue;
    const now = feedbackFields(set);
    for (const field of new Set([...Object.keys(old), ...Object.keys(now)])) {
      if (old[field] !== now[field]) keys.push(feedbackKey(set.id, field));
    }
  }
  return keys;
}
