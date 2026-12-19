import type { Block, UnitSystem } from "@pwr-bldr/shared";
import { useId, useState } from "react";
import { useUnits } from "../lib/displayPreferences";
import { LIMITS } from "../lib/draftReducer";
import { blockSummary } from "../lib/programSummary";
import { BlockColumns } from "./BlockColumns";
import { CollapsibleSection } from "./ui/collapsible-section";
import { useSection } from "./collapse";
import { ConfirmDialog } from "./ConfirmDialog";
import type { Editing } from "./editing";
import { ExerciseCard } from "./ExerciseCard";
import { Icon } from "./Icon";
import { RoundingSelect } from "./RoundingSelect";
import { type Sort, SortableList } from "./SortableList";
import { Button } from "./ui/button";
import { Textarea } from "./ui/textarea";

/** Coach notes limit shown in the counter (programs-ux FR-021). */
const COACH_NOTES_MAX = 1000;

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
  const { open, toggle } = useSection(block.id ?? `block-${block.title}`);

  return (
    <section ref={sort?.ref} style={sort?.style} aria-label={`Block ${block.title}`} className="flex flex-col gap-3 rounded-lg border border-border-color bg-surface p-4">
      <CollapsibleSection
        name={`block ${block.title}`}
        open={open}
        onOpenChange={toggle}
        header={
          <div className="flex flex-wrap items-center gap-2">
            {sort?.handle}
            <span aria-hidden="true" className="h-[18px] w-[3px] rounded-full bg-primary" />
            <h4 className="max-w-full min-w-0 truncate text-h3 text-text" title={block.title}>
              {block.title}
            </h4>
            {hasWeight && block.id && (
              <span className="max-md:hidden">
                <RoundingSelect blockId={block.id} unit={units.weight} />
              </span>
            )}
            <span className="text-label text-text-muted max-md:hidden">{blockSummary(block)}</span>
            <span className="flex-1" />
            {editing && (
              <div className="flex flex-wrap items-center gap-2">
                <BlockColumns block={block} editing={editing} />
                <Button
                  variant="secondary"
                  aria-label={`Duplicate block ${block.title}`}
                  disabled={editing.dayBlocks >= LIMITS.blocks}
                  onClick={() => editing.dispatch({ type: "duplicateBlock", ...editing.at })}
                >
                  <Icon.Copy />
                  <span className="max-md:sr-only">Duplicate</span>
                </Button>
                <Button variant="danger" aria-label={`Delete block ${block.title}`} onClick={() => setDeleting(true)}>
                  <Icon.Trash2 />
                  <span className="max-md:sr-only">Delete</span>
                </Button>
              </div>
            )}
          </div>
        }
      >
        <div className="flex flex-col gap-3 pt-3">
          {block.description && <p className="text-body text-text-muted">{block.description}</p>}
          {block.exercises.length === 0 && <p className="text-body text-text-muted">No exercises yet.</p>}
          <SortableList
            items={block.exercises}
            onMove={editing ? (from, to) => editing.dispatch({ type: "moveExercise", ...editing.at, from, to }) : undefined}
            label={(exercise) => exercise.exerciseName ?? "new exercise"}
          >
            {(exercise, e, exerciseSort) => (
              <ExerciseCard block={block} exercise={exercise} index={e} unitSystem={unitSystem} editing={editing} sort={exerciseSort} />
            )}
          </SortableList>
          {editing && (
            <div>
              <Button variant="ghost" disabled={block.exercises.length >= 100} onClick={() => editing.dispatch({ type: "addExercise", ...editing.at })}>
                <Icon.Plus />
                Add exercise
              </Button>
            </div>
          )}

          <div className="flex max-w-[480px] flex-col gap-2 border-t border-border-color pt-3">
            {editing ? (
              <>
                <div className="flex items-center justify-between">
                  <label htmlFor={notesId} className="flex items-center gap-2 text-label text-text">
                    <Icon.StickyNote />
                    Coach notes
                  </label>
                  <span className="text-body-sm text-text-muted">{block.notes.length}/{COACH_NOTES_MAX}</span>
                </div>
                <Textarea
                  id={notesId}
                  maxLength={COACH_NOTES_MAX}
                  placeholder="Cues, intent or reminders for this block"
                  value={block.notes}
                  onChange={(e) => editing.dispatch({ type: "setNotes", ...editing.at, notes: e.target.value })}
                />
              </>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <p className="flex items-center gap-2 text-label text-text">
                    <Icon.StickyNote />
                    Coach notes
                  </p>
                  <span className="text-body-sm text-text-muted">Read only</span>
                </div>
                <p className="text-body whitespace-pre-wrap text-text-muted">{block.notes || "No notes."}</p>
              </>
            )}
          </div>
        </div>
      </CollapsibleSection>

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
    </section>
  );
}
