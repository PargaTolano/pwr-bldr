import type { Block, BlockExercise, UnitSystem } from "@pwr-bldr/shared";
import { useState } from "react";
import { useDisplayPreferences, useUnits } from "../lib/displayPreferences";
import { exerciseProgress, exerciseSummary } from "../lib/programSummary";
import { cn } from "@/lib/cn";
import { ProgressPill } from "./ProgressPill";
import { useSection } from "./collapse";
import type { Editing } from "./editing";
import { ExerciseDetailDialog } from "./ExerciseDetailDialog";
import { ExercisePicker } from "./ExercisePicker";
import { Icon } from "./Icon";
import { SetTable } from "./SetTable";
import type { Sort } from "./SortableList";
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

  const remove = editing && at && (() => editing.dispatch({ type: "removeExercise", ...at }));

  // Design "Exercise · Bench Press": card (surface, border, radius 8, clipped). Header 52 px,
  // padding 0/8, gap 8 (padding 12/8 below 768 px, where the name may wrap to two lines and the
  // summary and Change are hidden; Change moves into the "…" menu, research R6). Then the set table
  // and, while editing, the footer (padding 4/8) with "Add set". Without an exercise the card is
  // dashed and its header asks for one ("Exercise — no exercise chosen").
  return (
    <>
      <CollapsibleSection
        ref={sort?.ref}
        style={sort?.style}
        role="group"
        aria-label={name || "New exercise"}
        data-slot="exercise-card"
        data-empty={empty || undefined}
        className={cn(
          "group/exercise flex flex-col overflow-hidden rounded-md border border-border-color bg-surface",
          empty && "border-dashed",
        )}
        name={name || "new exercise"}
        open={open}
        onOpenChange={toggle}
        header={(chevron) => (
          <div
            data-slot="exercise-header"
            // A collapsed card is drawn 52 px tall in all, border included.
            className="flex min-h-[52px] items-center gap-2 bg-surface px-2 max-md:py-3 md:group-data-[state=closed]/exercise:min-h-[50px]"
          >
            {chevron}
            {sort?.handle && <span className="contents max-md:hidden">{sort.handle}</span>}
            {empty ? (
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-3">
                {editing && (
                  <Button variant="secondary" onClick={() => setPicking(true)}>
                    <Icon.Plus />
                    Choose exercise
                  </Button>
                )}
                <span className="flex items-center gap-1.5 text-body-sm text-danger">
                  <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-danger" />
                  {error ?? "Choose an exercise before adding sets"}
                </span>
              </div>
            ) : (
              <div className="flex min-w-0 flex-1 items-center gap-3">
                <button
                  type="button"
                  className="min-w-0 rounded-sm text-left text-body-strong text-text underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-focus max-md:line-clamp-2 md:shrink-0 md:truncate [@media(pointer:coarse)]:min-h-11"
                  title={name}
                  onClick={() => setDetails(true)}
                >
                  {name}
                </button>
                <span className="min-w-0 truncate text-code whitespace-nowrap text-text-muted max-md:hidden">{summary}</span>
              </div>
            )}
            {!empty && <ProgressPill progress={progress} unit="done" />}
            {editing && at && remove && (
              empty ? (
                <IconButton tone="danger" aria-label={`Remove ${name || "new exercise"}`} onClick={remove}>
                  <Icon.Trash />
                </IconButton>
              ) : (
                <>
                  <Button variant="ghost" className="max-md:hidden" onClick={() => setPicking(true)}>
                    Change
                  </Button>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <IconButton aria-label={`More actions for ${name}`}>
                        <Icon.More />
                      </IconButton>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                      <DropdownMenuItem className="md:hidden" onSelect={() => setPicking(true)}>
                        Change exercise
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => setDetails(true)}>Exercise details</DropdownMenuItem>
                      <DropdownMenuItem data-variant="danger" onSelect={remove}>
                        Remove exercise
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </>
              )
            )}
          </div>
        )}
      >
        <div className="flex flex-col">
          {error && !empty && <p className="px-3 py-2 text-body-sm text-danger">{error}</p>}
          <SetTable block={block} exercise={exercise} index={index} unitSystem={unitSystem} editing={editing} />
          {editing && at && (
            <div data-slot="exercise-footer" className="flex px-2 py-1">
              <Button
                variant="ghost"
                aria-label={`Add set to ${name || "new exercise"}`}
                disabled={exercise.sets.length >= 100}
                onClick={() => editing.dispatch({ type: "addSet", ...at })}
              >
                <Icon.Plus />
                Add set
              </Button>
            </div>
          )}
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
    </>
  );
}
