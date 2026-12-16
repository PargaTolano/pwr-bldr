import type { Block, BlockExercise, UnitSystem } from "@pwr-bldr/shared";
import { useState } from "react";
import type { Editing } from "./editing";
import { ExerciseDetailDialog } from "./ExerciseDetailDialog";
import { ExercisePicker } from "./ExercisePicker";
import { SetTable } from "./SetTable";
import type { Sort } from "./SortableList";
import { Button } from "./ui/button";

interface Props {
  block: Block;
  exercise: BlockExercise;
  index: number;
  unitSystem: UnitSystem;
  editing?: Editing;
  sort?: Sort;
}

/** One exercise of a block: the container of its set table. */
export function ExerciseCard({ block, exercise, index, unitSystem, editing, sort }: Props) {
  const [picking, setPicking] = useState(false);
  const [details, setDetails] = useState(false);
  const at = editing && { ...editing.at, exercise: index };
  const name = exercise.exerciseName ?? exercise.exerciseId;
  const error = editing?.errors[`${editing.path}exercises.${index}.exerciseId`];

  return (
    <div ref={sort?.ref} style={sort?.style} role="group" aria-label={name || "New exercise"} className="space-y-2 rounded-md border border-border bg-card p-3">
      <div className="flex flex-wrap items-center gap-2">
        {sort?.handle}
        {exercise.exerciseId && (
          <button type="button" className="text-left font-medium underline" onClick={() => setDetails(true)}>
            {name}
          </button>
        )}
        {editing && at && (
          <>
            <Button size="sm" variant="ghost" onClick={() => setPicking(true)}>
              {exercise.exerciseId ? "Change" : "Choose exercise"}
            </Button>
            <Button size="sm" variant="ghost" aria-label={`Remove ${name || "new exercise"}`} onClick={() => editing.dispatch({ type: "removeExercise", ...at })}>
              Remove
            </Button>
          </>
        )}
      </div>
      {error && <p className="text-sm text-destructive">{error}</p>}

      <SetTable block={block} exercise={exercise} index={index} unitSystem={unitSystem} editing={editing} />

      {editing && at && picking && (
        <ExercisePicker
          taken={new Set(block.exercises.filter((_, i) => i !== index).map((other) => other.exerciseId))}
          onClose={() => setPicking(false)}
          onPick={(exerciseId, exerciseName) =>
            editing.dispatch({ type: "setExercise", ...at, exerciseId, exerciseName })
          }
        />
      )}
      {details && <ExerciseDetailDialog id={exercise.exerciseId} onClose={() => setDetails(false)} />}
    </div>
  );
}
