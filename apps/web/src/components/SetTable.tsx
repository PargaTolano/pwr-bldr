import {
  type Block,
  type BlockExercise,
  type Cell,
  type Column,
  type ExerciseSet,
  type FeedbackChange,
  formatRpe,
  performedError,
  type UnitSystem,
} from "@pwr-bldr/shared";
import { useEffect, useState } from "react";
import type { ExerciseAt } from "../lib/draftReducer";
import { columnLabel } from "./columnLabel";
import type { Editing } from "./editing";
import { canGiveFeedback, useViewFeedback } from "./feedback";
import { SetStatusCell } from "./SetStatusCell";
import { SortableList } from "./SortableList";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";

interface Props {
  block: Block;
  exercise: BlockExercise;
  index: number;
  unitSystem: UnitSystem;
  editing?: Editing;
}

export function SetTable({ block, exercise, index, unitSystem, editing }: Props) {
  const at: ExerciseAt | undefined = editing && { ...editing.at, exercise: index };
  const name = exercise.exerciseName ?? "new exercise";
  const view = useViewFeedback();
  /** Where a set's feedback goes: the draft while editing, else saved at once (FR-026). */
  const feedbackFor = (set: ExerciseSet, s: number): ((change: FeedbackChange) => void) | undefined => {
    if (editing && at) return (change) => editing.dispatch({ type: "setFeedback", ...at, set: s, change });
    if (!editing && view && canGiveFeedback(view.role) && set.id) {
      const id = set.id;
      return (change) => view.record(id, change);
    }
    return undefined;
  };

  return (
    <div className="space-y-2">
      {exercise.sets.length === 0 ? (
        <p className="text-sm text-muted-foreground">No sets yet.</p>
      ) : (
        <Table aria-label={`Sets of ${name}`} className="w-full text-left text-sm">
          <TableHeader>
            <TableRow className="border-b border-border text-muted-foreground">
              <TableHead className="p-2 font-medium">Status</TableHead>
              <TableHead className="w-12 p-2 font-medium">Set</TableHead>
              {block.columns.map((column) => (
                <TableHead key={column.clientId} className="p-2 font-medium whitespace-nowrap">
                  {columnLabel(column, unitSystem)}
                </TableHead>
              ))}
              {editing && (
                <TableHead className="p-2">
                  <span className="sr-only">Set actions</span>
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            <SortableList
              items={exercise.sets}
              onMove={at ? (from, to) => editing?.dispatch({ type: "moveSet", ...at, from, to }) : undefined}
              label={(_, s) => `set ${s + 1} of ${name}`}
            >
              {(set, s, sort) => {
                const errorAt = `${editing?.path}exercises.${index}.sets.${s}.values.`;
                const onFeedback = feedbackFor(set, s);
                const of = `${name}, set ${s + 1}`;
                return (
                  <TableRow ref={sort?.ref} style={sort?.style} className="border-b border-border">
                    <TableCell className="p-2 align-top">
                      <SetStatusCell set={set} of={of} readOnly={!onFeedback} onChange={(change) => onFeedback?.(change)} />
                    </TableCell>
                    <TableCell className="p-2 align-top">
                      <span className="flex items-center gap-1">
                        {sort?.handle}
                        {s + 1}
                      </span>
                    </TableCell>
                    {block.columns.map((column) => (
                      <TableCell key={column.clientId} className="p-2 align-top">
                        <ValueCell
                          set={set}
                          setNumber={s + 1}
                          exercise={exercise}
                          column={column}
                          editing={editing}
                          error={editing?.errors[`${errorAt}${column.clientId}`]}
                          onChange={(cell) =>
                            at && editing?.dispatch({ type: "setCell", ...at, set: s, columnId: column.clientId, cell })
                          }
                        />
                        {column.feedbackable && (
                          <PerformedValue
                            column={column}
                            of={of}
                            value={set.performed?.[column.clientId] ?? null}
                            onChange={
                              onFeedback &&
                              ((value) => onFeedback({ performed: { [column.clientId]: value } }))
                            }
                          />
                        )}
                      </TableCell>
                    ))}
                    {editing && at && (
                      <TableCell className="p-2 text-right align-top">
                        <Button size="sm" variant="ghost" aria-label={`Duplicate set ${s + 1} of ${name}`} onClick={() => editing.dispatch({ type: "duplicateSet", ...at, set: s })}>
                          Duplicate
                        </Button>
                        <Button size="sm" variant="ghost" aria-label={`Delete set ${s + 1} of ${name}`} onClick={() => editing.dispatch({ type: "removeSet", ...at, set: s })}>
                          ✕
                        </Button>
                        {/* The weight rule has no cell of its own when the block has no weight column. */}
                        {editing.errors[`${errorAt}weight`] && (
                          <p className="text-destructive">{editing.errors[`${errorAt}weight`]}</p>
                        )}
                      </TableCell>
                    )}
                  </TableRow>
                );
            }}
            </SortableList>
          </TableBody>
        </Table>
      )}
      {editing && at && (
        <Button size="sm" variant="outline" aria-label={`Add set to ${name}`} disabled={exercise.sets.length >= 100} onClick={() => editing.dispatch({ type: "addSet", ...at })}>
          Add set
        </Button>
      )}
    </div>
  );
}

function ValueCell({
  set,
  setNumber,
  exercise,
  column,
  editing,
  error,
  onChange,
}: {
  set: ExerciseSet;
  setNumber: number;
  exercise: BlockExercise;
  column: Column;
  editing?: Editing;
  error?: string;
  onChange: (cell: Cell | null) => void;
}) {
  const cell = set.values[column.clientId];
  const computed = cell?.source === "computed";
  const value = cell?.value ?? null;
  const shown = value === null ? "—" : column.type === "RPE" ? formatRpe(value) : String(value);
  const needsMax = computed && cell?.missingOneRepMax;
  const of = `${exercise.exerciseName ?? "new exercise"}, set ${setNumber}`;

  const missing = needsMax && (
    <span className="text-destructive">
      1RM missing
      {editing && exercise.exerciseId && (
        <Button
          size="sm"
          variant="ghost"
          onClick={() =>
            editing.onSetOneRepMax({ exerciseId: exercise.exerciseId, exerciseName: exercise.exerciseName ?? exercise.exerciseId })
          }
        >
          Set 1RM
        </Button>
      )}
    </span>
  );

  if (!editing) return <span>{needsMax ? missing : shown}</span>;

  const isRpe = column.type === "RPE";

  return (
    <div className="min-w-20">
      <div className="flex items-center gap-1">
        {isRpe && <span aria-hidden>@</span>}
        <Input
          type="number"
          className="h-8 w-24"
          aria-label={`${column.name}, ${of}`}
          aria-invalid={!!error}
          step={isRpe ? 0.5 : "any"}
          placeholder={computed ? "—" : undefined}
          value={value ?? ""}
          onChange={(e) => {
            if (e.target.value === "") return onChange(null);
            const next = Number(e.target.value);
            onChange(isRpe || column.type === "WEIGHT" ? { value: next, source: "manual" } : { value: next });
          }}
        />
        {computed && <span className="text-xs text-muted-foreground">auto</span>}
      </div>
      {missing}
      {isRpe && (!computed || value !== null) && (
        <Button
          size="sm"
          variant="ghost"
          aria-label={`${computed ? "Enter RPE by hand" : "Calculate RPE"}, ${of}`}
          onClick={() => {
            if (!computed) return onChange({ value: null, source: "computed" });
            onChange({ value, source: "manual" });
          }}
        >
          {computed ? "Manual" : "Auto"}
        </Button>
      )}
      {error && !needsMax && <p className="text-destructive">{error}</p>}
    </div>
  );
}

/** What was actually done, next to the prescription, in a feedbackable column (FR-008b). */
function PerformedValue({
  column,
  of,
  value,
  onChange,
}: {
  column: Column;
  of: string;
  value: number | null;
  onChange?: (value: number | null) => void;
}) {
  const [text, setText] = useState(value === null ? "" : String(value));
  useEffect(() => setText(value === null ? "" : String(value)), [value]);
  const parsed = text.trim() === "" ? null : Number(text);
  const error = parsed === null ? null : Number.isNaN(parsed) ? "Enter a number." : performedError(column.type, parsed);
  const label = `${column.name} performed, ${of}`;

  if (!onChange) {
    return value === null ? null : (
      <p className="text-xs text-muted-foreground" aria-label={label}>
        Done: {column.type === "RPE" ? formatRpe(value) : value}
      </p>
    );
  }
  return (
    <div className="mt-1">
      <Input
        type="number"
        className="h-7 w-24 text-xs"
        aria-label={label}
        aria-invalid={!!error}
        placeholder="Done"
        step={column.type === "RPE" ? 0.5 : "any"}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => !error && parsed !== value && onChange(parsed)}
      />
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  );
}
