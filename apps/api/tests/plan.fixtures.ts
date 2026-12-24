import { randomUUID } from "node:crypto";
import type { Cell, ProgramContent } from "@pwr-bldr/shared";

export const SECRET_NOTE = "secret note";
export const SECRET_REASON = "secret reason";
/** Numbers that only training results and 1RMs hold, so a leak is easy to find. */
export const HIDDEN_NUMBERS = [191.25, 77.75, 143.5, 151.5, 6.5, 8.5, 3.5];

export const SQUAT_ID = "00000000-0000-4000-8000-0000000000a1";

/** A stored program with results, 1RMs and computed and typed cells. Ids are new on every call. */
export function storedContent(): Omit<ProgramContent, "access"> {
  const col = { reps: randomUUID(), weight: randomUUID(), pct: randomUUID(), rpe: randomUUID() };
  const typed = (value: number): Cell => ({ value, source: "manual" });
  const computed = (value: number): Cell => ({ value, source: "computed" });
  return {
    id: randomUUID(),
    version: 9,
    editVersion: 4,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-03-05T18:00:00.000Z",
    name: "Block A",
    unitSystem: "METRIC",
    dayLabeling: "NUMBERED",
    oneRepMaxes: [
      { exerciseId: SQUAT_ID, exerciseName: "Barbell Squat", value: 191.25, sourceWeight: 151.5, sourceReps: 7 },
    ],
    weeks: [
      {
        id: randomUUID(),
        days: [
          {
            id: randomUUID(),
            type: "TRAINING",
            weekday: null,
            blocks: [
              {
                id: randomUUID(),
                title: "Main lift",
                description: null,
                notes: "Brace hard",
                columns: [
                  { clientId: col.reps, name: "Reps", type: "REPS", feedbackable: true },
                  { clientId: col.weight, name: "Weight", type: "WEIGHT", feedbackable: true },
                  { clientId: col.pct, name: "%1RM", type: "PERCENTAGE" },
                  { clientId: col.rpe, name: "RPE", type: "RPE" },
                ],
                exercises: [
                  {
                    id: randomUUID(),
                    exerciseId: SQUAT_ID,
                    exerciseName: "Barbell Squat",
                    sets: [
                      {
                        id: randomUUID(),
                        // A percentage was typed: weight and RPE come from the 1RM.
                        values: { [col.reps]: { value: 5 }, [col.pct]: typed(75), [col.weight]: computed(143.5), [col.rpe]: computed(6.5) },
                        status: "COMPLETED",
                        notes: SECRET_NOTE,
                        failureReason: "",
                        performed: { [col.reps]: 5, [col.weight]: 143.5 },
                      },
                      {
                        id: randomUUID(),
                        // A weight and an RPE were typed: the percentage comes from the 1RM.
                        values: { [col.reps]: { value: 4 }, [col.weight]: typed(120), [col.pct]: computed(77.75), [col.rpe]: typed(9) },
                        status: "ATTEMPTED",
                        notes: "",
                        failureReason: SECRET_REASON,
                        performed: { [col.reps]: 3, [col.weight]: 120, [col.rpe]: 8.5 },
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      },
    ],
  };
}

export const firstBlock = (content: Omit<ProgramContent, "access">) => content.weeks[0]!.days[0]!.blocks[0]!;
export const firstSets = (content: Omit<ProgramContent, "access">) => firstBlock(content).exercises[0]!.sets;
