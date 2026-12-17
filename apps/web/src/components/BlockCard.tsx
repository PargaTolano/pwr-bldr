import type { Block, UnitSystem } from "@pwr-bldr/shared";
import { useId, useState } from "react";
import { useUnits } from "../lib/displayPreferences";
import { BlockColumns } from "./BlockColumns";
import { ConfirmDialog } from "./ConfirmDialog";
import type { Editing } from "./editing";
import { ExerciseCard } from "./ExerciseCard";
import { type Sort, SortableList } from "./SortableList";
import { LIMITS } from "../lib/draftReducer";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { RoundingSelect } from "./RoundingSelect";
import { Textarea } from "./ui/textarea";

interface Props {
  block: Block;
  unitSystem: UnitSystem;
  editing?: Editing;
  sort?: Sort;
}

export function BlockCard({ block, unitSystem, editing, sort }: Props) {
  const [deleting, setDeleting] = useState(false);
  const notesId = useId();
  const units = useUnits(unitSystem);
  const hasWeight = block.columns.some((column) => column.type === "WEIGHT");

  return (
    <Card ref={sort?.ref} style={sort?.style} role="article" className="gap-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-1">
          {sort?.handle}
          <div>
            <h4 className="font-semibold">{block.title}</h4>
            {block.description && <p className="text-sm text-muted-foreground">{block.description}</p>}
            {hasWeight && block.id && <RoundingSelect blockId={block.id} unit={units.weight} />}
          </div>
        </div>
        {editing && (
          <div className="flex items-center gap-1">
            <Button
              size="sm"
              variant="ghost"
              aria-label={`Duplicate block ${block.title}`}
              disabled={editing.dayBlocks >= LIMITS.blocks}
              onClick={() => editing.dispatch({ type: "duplicateBlock", ...editing.at })}
            >
              Duplicate block
            </Button>
            <Button size="sm" variant="destructive" aria-label={`Delete block ${block.title}`} onClick={() => setDeleting(true)}>
              Delete block
            </Button>
          </div>
        )}
      </div>

      {editing && <BlockColumns block={block} unitSystem={unitSystem} editing={editing} />}
      {block.exercises.length === 0 && <p className="text-sm text-muted-foreground">No exercises yet.</p>}
      <SortableList
        items={block.exercises}
        onMove={editing ? (from, to) => editing.dispatch({ type: "moveExercise", ...editing.at, from, to }) : undefined}
        label={(exercise) => exercise.exerciseName ?? "new exercise"}
      >
        {(exercise, e, exerciseSort) => (
          <ExerciseCard
            block={block}
            exercise={exercise}
            index={e}
            unitSystem={unitSystem}
            editing={editing}
            sort={exerciseSort}
          />
        )}
      </SortableList>
      {editing && (
        <div>
          <Button size="sm" variant="outline" disabled={block.exercises.length >= 100} onClick={() => editing.dispatch({ type: "addExercise", ...editing.at })}>
            Add exercise
          </Button>
        </div>
      )}

      <div className="border-t border-border pt-3">
        {editing ? (
          <>
            <label htmlFor={notesId} className="text-sm font-medium">
              Coach Notes
            </label>
            <Textarea
              id={notesId}
              maxLength={5000}
              value={block.notes}
              onChange={(e) => editing.dispatch({ type: "setNotes", ...editing.at, notes: e.target.value })}
            />
          </>
        ) : (
          <>
            <p className="text-sm font-medium">Coach Notes</p>
            <p className="text-sm whitespace-pre-wrap text-muted-foreground">{block.notes || "No notes."}</p>
          </>
        )}
      </div>

      <ConfirmDialog
        open={deleting}
        title="Delete block?"
        description={`"${block.title}" and its exercises will be removed when you save.`}
        confirmLabel="Delete"
        onCancel={() => setDeleting(false)}
        onConfirm={() => {
          setDeleting(false);
          editing?.dispatch({ type: "removeBlock", ...editing.at });
        }}
      />
    </Card>
  );
}
