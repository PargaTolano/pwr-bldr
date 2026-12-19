import {
  type Block,
  type BlockExercise,
  type Cell,
  type Column,
  type ColumnType,
  type ExerciseSet,
  type FeedbackChange,
  formatRpe,
  linkAnchor,
  performedError,
  type UnitSystem,
  type WeightUnit,
} from "@pwr-bldr/shared";
import { Fragment, useEffect, useState } from "react";
import { type CellUnits, type Codec, codecFor } from "../lib/cellCodec";
import { calcKey } from "../lib/draftReducer";
import { useDisplayPreferences, useUnits } from "../lib/displayPreferences";
import type { ExerciseAt } from "../lib/draftReducer";
import { useRoundedRpe } from "../lib/roundedRpe";
import { displayWeight } from "../lib/weightDisplay";
import { columnLabel } from "./columnLabel";
import { FailureReasonRow } from "./FailureReasonRow";
import type { Editing } from "./editing";
import { canGiveFeedback, useViewFeedback } from "./feedback";
import { SetNotesCell } from "./SetNotesCell";
import { SetStatusCell } from "./SetStatusCell";
import { Icon } from "./Icon";
import { SortableList } from "./SortableList";
import { Button } from "./ui/button";
import { CellInput } from "./ui/cell-input";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";

interface Props {
  block: Block;
  exercise: BlockExercise;
  index: number;
  unitSystem: UnitSystem;
  editing?: Editing;
}

/** Fixed column widths from the design file (programs-ux-list-detail, Set table). */
const SET_WIDTH = 56;
const STATUS_WIDTH = 128;
const NOTES_WIDTH = 364;
const ACTIONS_WIDTH = 72;
const VALUE_WIDTH: Partial<Record<ColumnType, number>> = { WEIGHT: 88, DISTANCE: 88, PERCENTAGE: 72 };
const DONE_WIDTH: Partial<Record<ColumnType, number>> = { WEIGHT: 96, DISTANCE: 96 };
const valueWidth = (type: ColumnType) => VALUE_WIDTH[type] ?? 64;
const doneWidth = (type: ColumnType) => DONE_WIDTH[type] ?? 80;

export function SetTable({ block, exercise, index, unitSystem, editing }: Props) {
  const at: ExerciseAt | undefined = editing && { ...editing.at, exercise: index };
  const name = exercise.exerciseName ?? "new exercise";
  const view = useViewFeedback();
  const units = useUnits(unitSystem);
  const { prefs } = useDisplayPreferences();
  /** This viewer's weight rounding for the block (004 FR-026). Undefined means None. */
  const step = block.id ? prefs.rounding[block.id] : undefined;
  const roundedRpe = useRoundedRpe();
  /** Where a set's feedback goes: the draft while editing, else saved at once (FR-026). */
  const feedbackFor = (set: ExerciseSet, s: number): ((change: FeedbackChange) => void) | undefined => {
    if (editing && at) return (change) => editing.dispatch({ type: "setFeedback", ...at, set: s, change });
    if (!editing && view && canGiveFeedback(view.role) && set.id) {
      const id = set.id;
      return (change) => view.record(id, change);
    }
    return undefined;
  };

  // Each value column is followed by its own Done column when the column is feedbackable.
  const minWidth =
    SET_WIDTH +
    STATUS_WIDTH +
    block.columns.reduce((sum, c) => sum + valueWidth(c.type) + (c.feedbackable ? doneWidth(c.type) : 0), 0) +
    NOTES_WIDTH +
    (editing ? ACTIONS_WIDTH : 0);

  const columnCount =
    3 + block.columns.length + block.columns.filter((c) => c.feedbackable).length + (editing ? 1 : 0);

  return (
    <div className="space-y-2">
      {exercise.sets.length === 0 ? (
        <p className="text-body text-text-muted">No sets yet.</p>
      ) : (
        <div role="region" aria-label={`Sets for ${name}`} className="overflow-x-auto">
          <Table aria-label={`Sets of ${name}`} className="text-left text-body" style={{ minWidth }}>
            <TableHeader>
              <TableRow className="border-b border-border-color bg-surface-sunken">
                <TableHead className="px-2 py-1.5 text-caption text-text-muted" style={{ width: SET_WIDTH }}>Set</TableHead>
                <TableHead className="px-2 py-1.5 text-caption text-text-muted" style={{ width: STATUS_WIDTH }}>Status</TableHead>
                {block.columns.map((column) => (
                  <Fragment key={column.clientId}>
                    <TableHead className="px-2 py-1.5 text-caption text-text-muted whitespace-nowrap" style={{ width: valueWidth(column.type) }}>
                      {columnLabel(column, units)}
                    </TableHead>
                    {column.feedbackable && (
                      <TableHead className="px-2 py-1.5 text-caption text-text-muted" style={{ width: doneWidth(column.type) }}>
                        Done
                      </TableHead>
                    )}
                  </Fragment>
                ))}
                <TableHead className="px-3 py-1.5 text-caption text-text-muted" style={{ width: NOTES_WIDTH }}>Notes</TableHead>
                {editing && (
                  <TableHead className="px-2 py-1.5" style={{ width: ACTIONS_WIDTH }}>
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
                  const linked = linkAnchor(block, set) === "percentage";
                  const attempted = set.status === "ATTEMPTED";
                  return (
                    <Fragment>
                    <TableRow ref={sort?.ref} style={sort?.style} className={attempted ? "border-b-0" : "border-b border-border-color"}>
                      <TableCell className="px-2 py-1 align-top">
                        <span className="flex items-center gap-1 text-code text-text">
                          {sort?.handle}
                          {s + 1}
                        </span>
                      </TableCell>
                      <TableCell className="px-2 py-1 align-top">
                        <SetStatusCell
                          set={set}
                          setNumber={s + 1}
                          readOnly={!onFeedback}
                          onChange={(change) => onFeedback?.(change)}
                        />
                      </TableCell>
                      {block.columns.map((column) => (
                        <Fragment key={column.clientId}>
                          <TableCell className="px-2 py-1 align-top">
                            <ValueCell
                              set={set}
                              setNumber={s + 1}
                              exercise={exercise}
                              column={column}
                              units={units}
                              step={step}
                              linked={linked}
                              roundedRpe={roundedRpe.get(calcKey(block, exercise, set))}
                              editing={editing}
                              error={editing?.errors[`${errorAt}${column.clientId}`]}
                              onChange={(cell) =>
                                at && editing?.dispatch({ type: "setCell", ...at, set: s, columnId: column.clientId, cell })
                              }
                            />
                          </TableCell>
                          {column.feedbackable && (
                            <TableCell className="px-2 py-1 align-top">
                              <PerformedValue
                                column={column}
                                units={units}
                                of={of}
                                value={set.performed?.[column.clientId] ?? null}
                                onChange={
                                  onFeedback &&
                                  ((value) => onFeedback({ performed: { [column.clientId]: value } }))
                                }
                              />
                            </TableCell>
                          )}
                        </Fragment>
                      ))}
                      <TableCell className="px-3 py-1 align-top">
                        <SetNotesCell set={set} of={of} readOnly={!onFeedback} onChange={(change) => onFeedback?.(change)} />
                      </TableCell>
                      {editing && at && (
                        <TableCell className="px-2 py-1 align-top">
                          <div className="flex items-center gap-1">
                            <Button
                              size="icon-sm"
                              variant="ghost"
                              aria-label={`Duplicate set ${s + 1} of ${name}`}
                              onClick={() => editing.dispatch({ type: "duplicateSet", ...at, set: s })}
                            >
                              <Icon.Copy />
                            </Button>
                            <Button
                              size="icon-sm"
                              variant="danger"
                              aria-label={`Delete set ${s + 1} of ${name}`}
                              onClick={() => editing.dispatch({ type: "removeSet", ...at, set: s })}
                            >
                              <Icon.Trash2 />
                            </Button>
                          </div>
                          {/* The weight rule has no cell of its own when the block has no weight column. */}
                          {editing.errors[`${errorAt}weight`] && (
                            <p className="text-danger">{editing.errors[`${errorAt}weight`]}</p>
                          )}
                        </TableCell>
                      )}
                    </TableRow>
                    {attempted && (
                      <FailureReasonRow
                        set={set}
                        of={of}
                        columns={columnCount}
                        readOnly={!onFeedback}
                        onChange={(change) => onFeedback?.(change)}
                        style={sort?.style}
                      />
                    )}
                    </Fragment>
                  );
                }}
              </SortableList>
            </TableBody>
          </Table>
        </div>
      )}
      {editing && at && (
        <Button variant="secondary" aria-label={`Add set to ${name}`} disabled={exercise.sets.length >= 100} onClick={() => editing.dispatch({ type: "addSet", ...at })}>
          <Icon.Plus />
          Add set
        </Button>
      )}
    </div>
  );
}

/** A stored weight in kg, shown in the viewer's unit, marked when rounding changed it (004 FR-030a). */
function RoundedWeight({ kg, computed, unit, step }: { kg: number; computed: boolean; unit: WeightUnit; step?: number }) {
  const shown = displayWeight(kg, unit, computed, step);
  if (!shown.rounded) return <span>{shown.text}</span>;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span tabIndex={0} aria-label={`Rounded from ${shown.exact} ${unit}`} className="cursor-help">
          {shown.text} <span aria-hidden>≈</span>
        </span>
      </TooltipTrigger>
      <TooltipContent>{`Rounded from ${shown.exact} ${unit}`}</TooltipContent>
    </Tooltip>
  );
}

function ValueCell({
  set,
  setNumber,
  exercise,
  column,
  units,
  step,
  linked,
  roundedRpe,
  editing,
  error,
  onChange,
}: {
  set: ExerciseSet;
  setNumber: number;
  exercise: BlockExercise;
  column: Column;
  units: CellUnits;
  step?: number;
  linked: boolean;
  /** Computed RPE for the weight as this viewer sees it, when rounding changes it (viewing mode). */
  roundedRpe?: number | null;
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
  const codec = codecFor(column.type, units, step);

  const missing = needsMax && (
    <span className="text-danger">
      1RM missing
      {editing && exercise.exerciseId && (
        <Button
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

  if (!editing) {
    if (needsMax) return <span>{missing}</span>;
    if (value === null) return <span>—</span>;
    if (column.type === "WEIGHT") return <RoundedWeight kg={value} computed={computed} unit={units.weight} step={step} />;
    if (column.type === "RPE" && computed && roundedRpe !== undefined) {
      return <span>{roundedRpe === null ? "—" : formatRpe(roundedRpe)}</span>;
    }
    if (codec) return <span>{codec.display(value, computed)}</span>;
    return <span>{shown}</span>;
  }

  // A weight derived from a percentage and a 1RM is not typed, so a rounded one is shown, not entered (004 FR-028).
  if (column.type === "WEIGHT" && linked && computed && step !== undefined) {
    return (
      <div className="min-w-20">
        <div className="flex items-center gap-1">
          <RoundedWeight kg={value ?? 0} computed unit={units.weight} step={step} />
          <span className="text-body-sm text-text-muted">auto</span>
        </div>
        {missing}
      </div>
    );
  }

  if (codec) {
    return (
      <div className="min-w-20">
        <MetricInput
          column={column}
          codec={codec}
          value={value}
          computed={computed}
          of={of}
          error={error && !needsMax ? error : undefined}
          step={column.type === "WEIGHT" ? step : undefined}
          onCommit={(next) => {
            if (next === null) return onChange(null);
            onChange(column.type === "WEIGHT" ? { value: next, source: "manual" } : { value: next });
          }}
        />
        {computed && <span className="text-body-sm text-text-muted">auto</span>}
        {missing}
      </div>
    );
  }

  const isRpe = column.type === "RPE";

  return (
    <div className="min-w-20">
      <div className="flex items-center gap-1">
        {isRpe && <span aria-hidden>@</span>}
        <CellInput
          type="number"
          className="w-full"
          aria-label={`${column.name}, ${of}`}
          aria-invalid={!!error}
          step={isRpe ? 0.5 : "any"}
          placeholder={computed ? "—" : undefined}
          value={value ?? ""}
          onChange={(e) => {
            if (e.target.value === "") return onChange(null);
            const next = Number(e.target.value);
            onChange(isRpe ? { value: next, source: "manual" } : { value: next });
          }}
        />
        {computed && <span className="text-body-sm text-text-muted">auto</span>}
      </div>
      {missing}
      {isRpe && (!computed || value !== null) && (
        <Button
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
      {error && !needsMax && <p className="text-danger">{error}</p>}
    </div>
  );
}

/**
 * An input for a value in the viewer's unit. Weights, distances and power commit as the user types,
 * so linked weights and percentages follow at once. Time and rounded weights commit when the field
 * is left, because a half-typed time or weight would otherwise be stored.
 */
function MetricInput({
  column,
  codec,
  value,
  computed,
  of,
  error,
  step,
  onCommit,
}: {
  column: Column;
  codec: Codec;
  value: number | null;
  computed: boolean;
  of: string;
  error?: string;
  step?: number;
  onCommit: (value: number | null) => void;
}) {
  const shown = value === null ? "" : codec.input(value, computed);
  const [text, setText] = useState(shown);
  // Shows the stored value again only when it differs from what is typed, so "0." is not overwritten.
  useEffect(() => {
    const read = codec.read(text);
    if (!("value" in read) || read.value !== value) setText(shown);
    // Runs when the stored value or its display changes, reading `text` as it is then.
  }, [value, shown]);

  const commitOnChange = column.type !== "TIME" && step === undefined;
  const commit = (typed: string) => {
    if (typed.trim() === "") return value !== null && onCommit(null);
    const read = codec.read(typed);
    if ("error" in read) return;
    // On leaving the field, show the stored form (for example 0:10.50), but keep typing undisturbed.
    if (!commitOnChange) setText(codec.input(read.value, computed));
    if (read.value !== value) onCommit(read.value);
  };
  const local = text.trim() === "" ? undefined : codec.read(text);
  const message = local && "error" in local ? local.error : error;
  const label = `${column.name}, ${of}`;
  const isTime = column.type === "TIME";

  return (
    <div className="min-w-24">
      <CellInput
        type={isTime ? "text" : "number"}
        inputMode={isTime ? "text" : "decimal"}
        className="w-full"
        aria-label={label}
        aria-invalid={!!message}
        placeholder={isTime ? "m:ss" : computed ? "—" : undefined}
        step="any"
        value={text}
        onChange={(e) => {
          setText(e.target.value);
          if (commitOnChange) commit(e.target.value);
        }}
        onBlur={() => commit(text)}
        onKeyDown={(e) => {
          if (e.key === "Enter") commit(text);
        }}
      />
      {message && <p className="text-danger">{message}</p>}
    </div>
  );
}

/** What was actually done, next to the prescription, in a feedbackable column (FR-008b). */
function PerformedValue({
  column,
  units,
  of,
  value,
  onChange,
}: {
  column: Column;
  units: CellUnits;
  of: string;
  value: number | null;
  onChange?: (value: number | null) => void;
}) {
  const codec = codecFor(column.type, units);
  const shown = value === null ? "" : codec ? codec.input(value, false) : String(value);
  const [text, setText] = useState(shown);
  useEffect(() => setText(shown), [shown]);

  /** Performed values are stored in metric units, typed in the viewer's (004 FR-008b). */
  const read = (typed: string): { value: number | null } | { error: string } => {
    if (typed.trim() === "") return { value: null };
    if (codec) {
      const parsed = codec.read(typed);
      if ("error" in parsed) return parsed;
      const message = performedError(column.type, parsed.value);
      return message ? { error: message } : parsed;
    }
    const numeric = Number(typed);
    if (Number.isNaN(numeric)) return { error: "Enter a number." };
    const message = performedError(column.type, numeric);
    return message ? { error: message } : { value: numeric };
  };

  const parsed = read(text);
  const error = "error" in parsed ? parsed.error : null;
  const label = `${column.name} performed, ${of}`;

  if (!onChange) {
    if (value === null) return null;
    const done = codec ? codec.display(value, false) : column.type === "RPE" ? formatRpe(value) : value;
    return (
      <p className="text-body-sm text-text-muted" aria-label={label}>
        Done: {done}
      </p>
    );
  }
  return (
    <div className="mt-1 min-w-16">
      <CellInput
        type={column.type === "TIME" ? "text" : "number"}
        className="w-full"
        aria-label={label}
        aria-invalid={!!error}
        placeholder="Done"
        step={column.type === "RPE" ? 0.5 : "any"}
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => {
          if (error) return;
          const next = "value" in parsed ? parsed.value : null;
          if (next !== value) onChange(next);
        }}
      />
      {error && <p className="text-body-sm text-danger">{error}</p>}
    </div>
  );
}
