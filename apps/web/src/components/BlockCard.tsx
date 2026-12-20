import type { Block, UnitSystem } from "@pwr-bldr/shared";
import { useState } from "react";
import { cn } from "@/lib/cn";
import { useUnits } from "../lib/displayPreferences";
import { LIMITS } from "../lib/draftReducer";
import { blockSummary } from "../lib/programSummary";
import { BlockColumns } from "./BlockColumns";
import { CoachNotes } from "./CoachNotes";
import { CollapsibleSection } from "./ui/collapsible-section";
import { useSection } from "./collapse";
import { ConfirmDialog } from "./ConfirmDialog";
import type { Editing } from "./editing";
import { ExerciseCard } from "./ExerciseCard";
import { Icon } from "./Icon";
import { RoundingSelect } from "./RoundingSelect";
import { type Sort, SortableList } from "./SortableList";
import { Button } from "./ui/button";

interface Props {
  block: Block;
  unitSystem: UnitSystem;
  editing?: Editing;
  sort?: Sort;
}

/**
 * A block (design "Block · Upper Strength"): no card of its own; a column with gap 8 of the header,
 * its exercises, the coach notes and the footer ("Add exercise").
 *
 * Header: 48 px, padding 0/8, gap 8 (4 below 768 px): chevron, grip, 3×18 primary bar, name
 * (Heading 3), rounding pill, summary (Code muted), then Columns, Duplicate and Delete, which are
 * icon-only below 768 px, where the rounding moves into the Columns menu (research R6).
 */
export function BlockCard({ block, unitSystem, editing, sort }: Props) {
  const [deleting, setDeleting] = useState(false);
  const units = useUnits(unitSystem);
  const hasWeight = block.columns.some((column) => column.type === "WEIGHT");
  const rounding = hasWeight && block.id ? <RoundingSelect blockId={block.id} unit={units.weight} /> : null;
  const { open, toggle } = useSection(block.id ?? `block-${block.title}`);

  return (
    <>
      <CollapsibleSection
        ref={sort?.ref}
        style={sort?.style}
        aria-label={`Block ${block.title}`}
        data-slot="block"
        className="flex flex-col gap-2"
        name={`block ${block.title}`}
        open={open}
        onOpenChange={toggle}
        header={(chevron) => (
          <div data-slot="block-header" className={cn("flex h-12 min-w-0 items-center px-2 md:gap-2", editing ? "gap-1" : "gap-2")}>
            {chevron}
            {sort?.handle && <span className="contents max-md:hidden">{sort.handle}</span>}
            <span aria-hidden="true" className="h-[18px] w-[3px] shrink-0 rounded-[2px] bg-primary" />
            <h4 className="min-w-0 truncate text-h3 text-text" title={block.title}>
              {block.title}
            </h4>
            {/* Rounding is a viewer setting: on phones it is in the Columns menu while editing. */}
            {rounding && <span className={cn("contents", editing && "max-md:hidden")}>{rounding}</span>}
            <span
              className={cn(
                "min-w-0 shrink truncate text-code whitespace-nowrap text-text-muted",
                editing || rounding ? "max-md:hidden" : undefined,
              )}
            >
              {blockSummary(block)}
            </span>
            <span className="flex-1" />
            {editing && (
              <>
                <BlockColumns block={block} editing={editing} units={units} rounding={rounding} />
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
                  <Icon.Trash />
                  <span className="max-md:sr-only">Delete</span>
                </Button>
              </>
            )}
          </div>
        )}
      >
        <div className="flex flex-col gap-2">
          {block.description && <p className="px-2 text-body text-text-muted">{block.description}</p>}
          {block.exercises.length === 0 && <p className="px-2 text-body text-text-muted">No exercises yet.</p>}
          <SortableList
            items={block.exercises}
            onMove={editing ? (from, to) => editing.dispatch({ type: "moveExercise", ...editing.at, from, to }) : undefined}
            label={(exercise) => exercise.exerciseName ?? "new exercise"}
          >
            {(exercise, e, exerciseSort) => (
              <ExerciseCard block={block} exercise={exercise} index={e} unitSystem={unitSystem} editing={editing} sort={exerciseSort} />
            )}
          </SortableList>
          <CoachNotes
            notes={block.notes}
            onChange={editing && ((notes) => editing.dispatch({ type: "setNotes", ...editing.at, notes }))}
          />
          {editing && (
            <div data-slot="block-footer" className="flex gap-1">
              <Button
                variant="ghost"
                disabled={block.exercises.length >= 100}
                onClick={() => editing.dispatch({ type: "addExercise", ...editing.at })}
              >
                <Icon.Plus />
                Add exercise
              </Button>
            </div>
          )}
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
    </>
  );
}
