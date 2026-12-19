import {
  type Block,
  type BlockExercise,
  type Cell,
  type Column,
  type ColumnType,
  type ExerciseSet,
  type FeedbackChange,
  linkAnchor,
  performedError,
  type UnitSystem,
  type WeightUnit,
} from "@pwr-bldr/shared";
import { type CSSProperties, Fragment, type ReactNode, useEffect, useId, useState } from "react";
import { cn } from "@/lib/cn";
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
import { IconButton } from "./ui/icon-button";
import { CellInput } from "./ui/cell-input";
import { Tooltip, TooltipContent, TooltipTrigger } from "./ui/tooltip";

interface Props {
  block: Block;
  exercise: BlockExercise;
  index: number;
  unitSystem: UnitSystem;
  editing?: Editing;
}

/**
 * Fixed column widths from the design (research R5; design "Set table header", "Set row"). Each
 * feedbackable column is followed by its own Done column. Notes takes the rest, but never less than
 * NOTES_MIN (NOTES_MIN_MOBILE below md, which is what the mobile frames leave it); when the columns do
 * not fit, the table scrolls inside its card.
 */
const SET_WIDTH = 56;
const STATUS_WIDTH = 128;
const NOTES_MIN = 240;
const NOTES_MIN_MOBILE = 16;
const ACTIONS_WIDTH = 72;
/** The rows' side padding (0/8). */
const ROW_PADDING = 16;
const VALUE_WIDTH: Partial<Record<ColumnType, number>> = { WEIGHT: 88, DISTANCE: 88, PERCENTAGE: 72 };
const DONE_WIDTH: Partial<Record<ColumnType, number>> = { WEIGHT: 96, DISTANCE: 96 };
const valueWidth = (type: ColumnType) => VALUE_WIDTH[type] ?? 64;
const doneWidth = (type: ColumnType) => DONE_WIDTH[type] ?? 80;

const headCell = "flex h-full shrink-0 items-center text-caption whitespace-nowrap";
const bodyCell = "flex h-full shrink-0 items-center";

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

  const fixedWidth =
    ROW_PADDING +
    SET_WIDTH +
    STATUS_WIDTH +
    block.columns.reduce((sum, c) => sum + valueWidth(c.type) + (c.feedbackable ? doneWidth(c.type) : 0), 0) +
    (editing ? ACTIONS_WIDTH : 0);
  const minWidths = {
    "--table-min": `${fixedWidth + NOTES_MIN_MOBILE}px`,
    "--table-min-md": `${fixedWidth + NOTES_MIN}px`,
  } as CSSProperties;

  if (exercise.sets.length === 0) return <p className="px-3 py-2 text-body text-text-muted">No sets yet.</p>;

  // The region is `relative`: the sr-only descriptions in the cells are absolutely positioned and
  // would otherwise escape the scroll area and widen the page.
  return (
    <div role="region" aria-label={`Sets for ${name}`} className="relative overflow-x-auto">
      <div role="table" aria-label={`Sets of ${name}`} className="flex min-w-(--table-min) flex-col md:min-w-(--table-min-md)" style={minWidths}>
        <div role="rowgroup">
          <div role="row" data-slot="set-table-header" className="flex h-8 items-center bg-surface-sunken px-2 text-text-muted">
            <span role="columnheader" className={cn(headCell, "pl-5")} style={{ width: SET_WIDTH }}>
              Set
            </span>
            <span role="columnheader" className={cn(headCell, "px-2")} style={{ width: STATUS_WIDTH }}>
              Status
            </span>
            {block.columns.map((column) => (
              <Fragment key={column.clientId}>
                <span role="columnheader" className={cn(headCell, "justify-end px-2")} style={{ width: valueWidth(column.type) }}>
                  {columnLabel(column, units)}
                </span>
                {column.feedbackable && (
                  <span
                    role="columnheader"
                    className={cn(headCell, "justify-end pr-4 pl-2 text-primary")}
                    style={{ width: doneWidth(column.type) }}
                  >
                    Done
                  </span>
                )}
              </Fragment>
            ))}
            <span role="columnheader" className={cn(headCell, "min-w-0 flex-1 px-3")}>
              Notes
            </span>
            {editing && (
              <span role="columnheader" className={headCell} style={{ width: ACTIONS_WIDTH }}>
                <span className="sr-only">Set actions</span>
              </span>
            )}
          </div>
        </div>
        <div role="rowgroup">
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
              const weightError = editing?.errors[`${errorAt}weight`];
              return (
                <div ref={sort?.ref} style={sort?.style} data-slot="set-row" className="flex flex-col bg-surface px-2">
                  <div role="row" className="flex min-h-12 items-center">
                    <span role="cell" className={cn(bodyCell, "gap-1 pr-1 text-code text-text")} style={{ width: SET_WIDTH }}>
                      {sort?.handle}
                      {s + 1}
                    </span>
                    <span role="cell" className={cn(bodyCell, "pr-1 pl-2")} style={{ width: STATUS_WIDTH }}>
                      <SetStatusCell
                        set={set}
                        setNumber={s + 1}
                        readOnly={!onFeedback}
                        onChange={(change) => onFeedback?.(change)}
                      />
                    </span>
                    {block.columns.map((column) => (
                      <Fragment key={column.clientId}>
                        <span role="cell" className={cn(bodyCell, "justify-end px-2")} style={{ width: valueWidth(column.type) }}>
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
                        </span>
                        {column.feedbackable && (
                          <span
                            role="cell"
                            className={cn(bodyCell, onFeedback ? "px-2" : "justify-end pr-4 pl-2")}
                            style={{ width: doneWidth(column.type) }}
                          >
                            <PerformedValue
                              column={column}
                              units={units}
                              of={of}
                              value={set.performed?.[column.clientId] ?? null}
                              onChange={onFeedback && ((value) => onFeedback({ performed: { [column.clientId]: value } }))}
                            />
                          </span>
                        )}
                      </Fragment>
                    ))}
                    <span role="cell" className={cn(bodyCell, "min-w-0 flex-1 px-3")}>
                      <SetNotesCell set={set} of={of} readOnly={!onFeedback} onChange={(change) => onFeedback?.(change)} />
                    </span>
                    {editing && at && (
                      <span role="cell" className={cn(bodyCell, "justify-end gap-1")} style={{ width: ACTIONS_WIDTH }}>
                        <IconButton
                          aria-label={`Duplicate set ${s + 1} of ${name}`}
                          onClick={() => editing.dispatch({ type: "duplicateSet", ...at, set: s })}
                        >
                          <Icon.Copy />
                        </IconButton>
                        <IconButton
                          tone="danger"
                          aria-label={`Delete set ${s + 1} of ${name}`}
                          onClick={() => editing.dispatch({ type: "removeSet", ...at, set: s })}
                        >
                          <Icon.Trash />
                        </IconButton>
                      </span>
                    )}
                  </div>
                  {/* The weight rule has no cell of its own when the block has no weight column. */}
                  {weightError && <p className="pb-2 pl-16 text-body-sm text-danger">{weightError}</p>}
                  {set.status === "ATTEMPTED" && (
                    <FailureReasonRow set={set} of={of} readOnly={!onFeedback} onChange={(change) => onFeedback?.(change)} />
                  )}
                </div>
              );
            }}
          </SortableList>
        </div>
      </div>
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

/** Shown, not typed: a calculated value is muted and described as such (research R6). */
function Shown({ children, calculated, missing }: { children: ReactNode; calculated?: boolean; missing?: boolean }) {
  const id = useId();
  const note = missing ? "1RM missing: set it in the 1RM panel" : calculated ? "Calculated" : undefined;
  return (
    <span className="text-right text-code text-text-muted" aria-describedby={note ? id : undefined} tabIndex={note ? 0 : undefined}>
      {missing ? "—" : children}
      {note && (
        <span id={id} className="sr-only">
          {note}
        </span>
      )}
    </span>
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
  const needsMax = !!(computed && cell?.missingOneRepMax);
  const of = `${exercise.exerciseName ?? "new exercise"}, set ${setNumber}`;
  const codec = codecFor(column.type, units, step);

  if (!editing) {
    if (needsMax || value === null) return <Shown missing={needsMax}>—</Shown>;
    if (column.type === "WEIGHT") {
      return (
        <Shown calculated={computed}>
          <RoundedWeight kg={value} computed={computed} unit={units.weight} step={step} />
        </Shown>
      );
    }
    if (column.type === "RPE" && computed && roundedRpe !== undefined) {
      return <Shown calculated>{roundedRpe === null ? "—" : String(roundedRpe)}</Shown>;
    }
    const text = codec ? codec.display(value, computed) : String(value);
    return <Shown calculated={computed}>{text}</Shown>;
  }

  // A weight derived from a percentage and a 1RM is not typed, so a rounded one is shown, not entered (004 FR-028).
  if (column.type === "WEIGHT" && linked && computed && step !== undefined) {
    return (
      <Shown calculated missing={needsMax}>
        <RoundedWeight kg={value ?? 0} computed unit={units.weight} step={step} />
      </Shown>
    );
  }

  const describe = needsMax ? "1RM missing: set it in the 1RM panel" : computed ? "Calculated" : undefined;

  if (codec) {
    return (
      <MetricInput
        column={column}
        codec={codec}
        value={value}
        computed={computed}
        of={of}
        description={describe}
        error={error && !needsMax ? error : undefined}
        step={column.type === "WEIGHT" ? step : undefined}
        onCommit={(next) => {
          if (next === null) return onChange(null);
          onChange(column.type === "WEIGHT" ? { value: next, source: "manual" } : { value: next });
        }}
      />
    );
  }

  const isRpe = column.type === "RPE";
  // An RPE typed by hand can go back to the calculated one (research R6).
  const canReturn = isRpe && !computed;

  return (
    <CellBox error={error && !needsMax ? error : undefined} description={describe}>
      {(described) => (
        <>
          <CellInput
            type="number"
            className={cn("w-full", computed && "text-text-muted", canReturn && "group-focus-within/cell:pr-7")}
            aria-label={`${column.name}, ${of}`}
            aria-invalid={!!error}
            aria-describedby={described}
            step={isRpe ? 0.5 : "any"}
            value={value ?? ""}
            onChange={(e) => {
              if (e.target.value === "") return onChange(null);
              const next = Number(e.target.value);
              onChange(isRpe ? { value: next, source: "manual" } : { value: next });
            }}
          />
          {canReturn && (
            <button
              type="button"
              aria-label={`Return to automatic, ${of}`}
              className="absolute top-1/2 right-1 hidden size-5 -translate-y-1/2 items-center justify-center rounded-sm text-text-muted outline-none group-focus-within/cell:flex hover:text-primary focus-visible:ring-2 focus-visible:ring-focus"
              onClick={() => onChange({ value: null, source: "computed" })}
            >
              <Icon.RotateCcw className="size-3.5" />
            </button>
          )}
        </>
      )}
    </CellBox>
  );
}

/** A cell input's box: the description and error are linked to the input; an error shows below. */
function CellBox({
  error,
  description,
  children,
}: {
  error?: string;
  description?: string;
  children: (describedBy: string | undefined) => ReactNode;
}) {
  const id = useId();
  const ids = [description && `${id}-d`, error && `${id}-e`].filter(Boolean).join(" ") || undefined;
  return (
    <div className="group/cell relative w-full">
      {children(ids)}
      {description && (
        <span id={`${id}-d`} className="sr-only">
          {description}
        </span>
      )}
      {error && (
        <p id={`${id}-e`} className="absolute top-full right-0 z-10 mt-0.5 w-max max-w-60 rounded-sm bg-surface-raised px-2 py-1 text-body-sm text-danger shadow-menu">
          {error}
        </p>
      )}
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
  description,
  error,
  step,
  onCommit,
}: {
  column: Column;
  codec: Codec;
  value: number | null;
  computed: boolean;
  of: string;
  /** Says the value is calculated, or that its 1RM is missing. */
  description?: string;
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
    <CellBox error={message || undefined} description={description}>
      {(described) => (
        <CellInput
          type={isTime ? "text" : "number"}
          inputMode={isTime ? "text" : "decimal"}
          className={cn("w-full", computed && "text-text-muted")}
          aria-label={label}
          aria-invalid={!!message}
          aria-describedby={described}
          placeholder={isTime ? "m:ss" : "—"}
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
      )}
    </CellBox>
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
    const done = value === null ? "—" : codec ? codec.display(value, false) : value;
    return (
      <span className="text-right text-code text-text" aria-label={`${label}: ${done}`}>
        {done}
      </span>
    );
  }
  return (
    <CellBox error={error ?? undefined}>
      {(described) => (
        <CellInput
          type={column.type === "TIME" ? "text" : "number"}
          className="w-full"
          aria-label={label}
          aria-invalid={!!error}
          aria-describedby={described}
          step={column.type === "RPE" ? 0.5 : "any"}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => {
            if (error) return;
            const next = "value" in parsed ? parsed.value : null;
            if (next !== value) onChange(next);
          }}
        />
      )}
    </CellBox>
  );
}
