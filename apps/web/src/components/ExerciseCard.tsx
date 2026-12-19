import type { Block, BlockExercise, UnitSystem } from "@pwr-bldr/shared";
import { useState } from "react";
import { useDisplayPreferences, useUnits } from "../lib/displayPreferences";
import { exerciseProgress, exerciseSummary, progressTone } from "../lib/programSummary";
import { useSection } from "./collapse";
import type { Editing } from "./editing";
import { ExerciseDetailDialog } from "./ExerciseDetailDialog";
import { ExercisePicker } from "./ExercisePicker";
import { Icon } from "./Icon";
import { SetTable } from "./SetTable";
import type { Sort } from "./SortableList";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { IconButton } from "./ui/icon-button";
import { CollapsibleSection } from "./ui/collapsible-section";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "./ui/dropdown-menu";

interface Props {
  block: Block;
  exercise: BlockExercise;
  index: number;
  unitSystem: UnitSystem;
  editing?: Editing;
  sort?: Sort;
}

/** One exercise of a block: a collapsible header (summary, progress, editing actions) over its set table. */
export function ExerciseCard({ block, exercise, index, unitSystem, editing, sort }: Props) {
  const [picking, setPicking] = useState(false);
  const [details, setDetails] = useState(false);
  const at = editing && { ...editing.at, exercise: index };
  const name = exercise.exerciseName ?? exercise.exerciseId;
  const error = editing?.errors[`${editing.path}exercises.${index}.exerciseId`];
  const units = useUnits(unitSystem);
  const { open, toggle } = useSection(exercise.id ?? `exercise-${block.id ?? block.title}-${index}`);
  const empty = !exercise.exerciseId;
  const progress = exerciseProgress(exercise);
  const { prefs } = useDisplayPreferences();
  const step = block.id ? prefs.rounding[block.id] : undefined;
  const summary = exerciseSummary(exercise, block, units.weight, step);

  return (
    <div ref={sort?.ref} style={sort?.style} role="group" aria-label={name || "New exercise"} className="flex flex-col gap-2 rounded-md border border-border-color bg-surface-sunken p-3">
      <CollapsibleSection
        name={name || "new exercise"}
        open={open}
        onOpenChange={toggle}
        header={
          <div className="flex flex-wrap items-center gap-2">
            {sort?.handle}
            {!empty ? (
              <div className="min-w-0">
                <button
                  type="button"
                  className="block max-w-full [@media(pointer:coarse)]:min-h-11 truncate text-left text-body-strong text-text underline-offset-4 hover:underline"
                  title={name}
                  onClick={() => setDetails(true)}
                >
                  {name}
                </button>
                <span className="block text-body-sm text-text-muted max-md:hidden">{summary}</span>
              </div>
            ) : (
              <span className="text-body-strong text-text-muted">New exercise</span>
            )}
            <span className="flex-1" />
            {!empty && (
              <Badge tone={progressTone(progress)}>
                {progress.done}/{progress.total} done
              </Badge>
            )}
            {editing && at && (
              <div className="flex items-center gap-1">
                <Button variant="ghost" onClick={() => setPicking(true)}>
                  {empty ? "Choose exercise" : "Change"}
                </Button>
                {empty ? (
                  <IconButton tone="danger" aria-label={`Remove ${name || "new exercise"}`} onClick={() => editing.dispatch({ type: "removeExercise", ...at })}>
                    <Icon.Trash />
                  </IconButton>
                ) : (
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <IconButton aria-label={`More actions for ${name}`}>
                        <Icon.More />
                      </IconButton>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem onSelect={() => setDetails(true)}>Exercise details</DropdownMenuItem>
                      <DropdownMenuItem className="text-danger" onSelect={() => editing.dispatch({ type: "removeExercise", ...at })}>
                        Remove exercise
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                )}
              </div>
            )}
          </div>
        }
      >
        <div className="flex flex-col gap-2 pt-2">
          {error && <p className="text-body text-danger">{error}</p>}
          <SetTable block={block} exercise={exercise} index={index} unitSystem={unitSystem} editing={editing} />
        </div>
      </CollapsibleSection>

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
