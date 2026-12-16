import {
  type Block,
  type Cell,
  type Column,
  formatRpe,
  type Row,
  type UnitSystem,
  weightUnit,
} from "@pwr-bldr/shared";
import { useState } from "react";
import type { BlockAt, DraftAction } from "../lib/draftReducer";
import type { Errors } from "../lib/validation";
import { ColumnDialog } from "./ColumnDialog";
import { ConfirmDialog } from "./ConfirmDialog";
import { ExerciseDetailDialog } from "./ExerciseDetailDialog";
import { ExercisePicker } from "./ExercisePicker";
import type { ExerciseRef } from "./OneRepMaxPanel";
import { Button } from "./ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "./ui/table";
import { Input } from "./ui/input";

export interface Editing {
  at: BlockAt;
  errors: Errors;
  /** Error path of this block, ending in a dot. */
  path: string;
  dispatch: (action: DraftAction) => void;
  onSetOneRepMax: (exercise: ExerciseRef) => void;
}

interface Props {
  block: Block;
  unitSystem: UnitSystem;
  editing?: Editing;
}

export function ProgramTable({ block, unitSystem, editing }: Props) {
  const [columnDialog, setColumnDialog] = useState<{ column?: Column } | null>(null);
  const [removingColumn, setRemovingColumn] = useState<Column | null>(null);
  const [picking, setPicking] = useState<number | null>(null);
  const [details, setDetails] = useState<string | null>(null);
  const unit = weightUnit(unitSystem);

  const header = (column: Column) =>
    column.type === "WEIGHT" ? `${column.name} (${unit})` : column.name;

  return (
    <div className="space-y-2">
      <div>
        <Table className="w-full text-left text-sm">
          <TableHeader>
            <TableRow className="border-b border-border text-muted-foreground">
              {block.columns.map((column, index) => (
                <TableHead key={column.clientId} className="p-2 align-top font-medium whitespace-nowrap">
                  {header(column)}
                  {editing && (
                    <span className="mt-1 flex gap-1">
                      <Button size="sm" variant="ghost" aria-label={`Edit column ${column.name}`} onClick={() => setColumnDialog({ column })}>
                        ✎
                      </Button>
                      <Button size="sm" variant="ghost" aria-label={`Move column ${column.name} left`} disabled={index === 0} onClick={() => editing.dispatch({ type: "moveColumn", ...editing.at, columnId: column.clientId, offset: -1 })}>
                        ←
                      </Button>
                      <Button size="sm" variant="ghost" aria-label={`Move column ${column.name} right`} disabled={index === block.columns.length - 1} onClick={() => editing.dispatch({ type: "moveColumn", ...editing.at, columnId: column.clientId, offset: 1 })}>
                        →
                      </Button>
                      {column.type !== "EXERCISE" && (
                        <Button size="sm" variant="ghost" aria-label={`Remove column ${column.name}`} onClick={() => setRemovingColumn(column)}>
                          ✕
                        </Button>
                      )}
                    </span>
                  )}
                </TableHead>
              ))}
              {editing && (
                <TableHead className="p-2">
                  <span className="sr-only">Row actions</span>
                </TableHead>
              )}
            </TableRow>
          </TableHeader>
          <TableBody>
            {block.rows.map((row, r) => (
              <TableRow key={row.id ?? r} className="border-b border-border">
                {block.columns.map((column) => (
                  <TableCell key={column.clientId} className="p-2 align-top">
                    {column.type === "EXERCISE" ? (
                      <ExerciseCell
                        row={row}
                        error={editing?.errors[`${editing.path}rows.${r}.exerciseId`]}
                        editing={!!editing}
                        onDetails={() => setDetails(row.exerciseId)}
                        onPick={() => setPicking(r)}
                      />
                    ) : (
                      <ValueCell
                        row={row}
                        rowNumber={r + 1}
                        column={column}
                        bound={!!column.boundPercentageColumnClientId && row.values[column.boundPercentageColumnClientId] !== undefined}
                        editing={editing}
                        error={editing?.errors[`${editing.path}rows.${r}.values.${column.clientId}`]}
                        onChange={(cell) =>
                          editing?.dispatch({ type: "setCell", ...editing.at, row: r, columnId: column.clientId, cell })
                        }
                      />
                    )}
                  </TableCell>
                ))}
                {editing && (
                  <TableCell className="p-2 text-right align-top">
                    <Button size="sm" variant="ghost" aria-label={`Remove row ${r + 1}`} onClick={() => editing.dispatch({ type: "removeRow", ...editing.at, row: r })}>
                      ✕
                    </Button>
                    {/* The weight rule has no cell of its own when the block has no weight column. */}
                    {editing.errors[`${editing.path}rows.${r}.values.weight`] && (
                      <p className="text-destructive">{editing.errors[`${editing.path}rows.${r}.values.weight`]}</p>
                    )}
                  </TableCell>
                )}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      {block.rows.length === 0 && <p className="text-sm text-muted-foreground">No exercises yet.</p>}
      {editing && (
        <div className="flex gap-2">
          <Button size="sm" variant="outline" onClick={() => editing.dispatch({ type: "addRow", ...editing.at })}>
            Add row
          </Button>
          <Button size="sm" variant="outline" disabled={block.columns.length >= 7} onClick={() => setColumnDialog({})}>
            Add column
          </Button>
        </div>
      )}

      {editing && columnDialog && (
        <ColumnDialog
          block={block}
          column={columnDialog.column}
          onClose={() => setColumnDialog(null)}
          onSubmit={(input) =>
            editing.dispatch(
              columnDialog.column
                ? { type: "updateColumn", ...editing.at, columnId: columnDialog.column.clientId, column: input }
                : { type: "addColumn", ...editing.at, column: input },
            )
          }
        />
      )}
      <ConfirmDialog
        open={removingColumn !== null}
        title="Remove column?"
        description={`The values in "${removingColumn?.name}" will be removed.`}
        confirmLabel="Remove column"
        onCancel={() => setRemovingColumn(null)}
        onConfirm={() => {
          if (removingColumn) {
            editing?.dispatch({ type: "removeColumn", ...editing.at, columnId: removingColumn.clientId });
          }
          setRemovingColumn(null);
        }}
      />
      {editing && picking !== null && (
        <ExercisePicker
          taken={new Set(block.rows.filter((_, i) => i !== picking).map((row) => row.exerciseId))}
          onClose={() => setPicking(null)}
          onPick={(exerciseId, exerciseName) =>
            editing.dispatch({ type: "setExercise", ...editing.at, row: picking, exerciseId, exerciseName })
          }
        />
      )}
      {details && <ExerciseDetailDialog id={details} onClose={() => setDetails(null)} />}
    </div>
  );
}

function ExerciseCell({
  row,
  error,
  editing,
  onDetails,
  onPick,
}: {
  row: Row;
  error?: string;
  editing: boolean;
  onDetails: () => void;
  onPick: () => void;
}) {
  return (
    <div className="min-w-40">
      {row.exerciseId && (
        <button type="button" className="text-left underline" onClick={onDetails}>
          {row.exerciseName ?? row.exerciseId}
        </button>
      )}
      {editing && (
        <Button size="sm" variant="ghost" onClick={onPick}>
          {row.exerciseId ? "Change" : "Choose exercise"}
        </Button>
      )}
      {error && <p className="text-destructive">{error}</p>}
    </div>
  );
}

function ValueCell({
  row,
  rowNumber,
  column,
  bound,
  editing,
  error,
  onChange,
}: {
  row: Row;
  rowNumber: number;
  column: Column;
  /** A weight bound to a percentage that this row has. */
  bound: boolean;
  editing?: Editing;
  error?: string;
  onChange: (cell: Cell | null) => void;
}) {
  const cell = row.values[column.clientId];
  const computed = bound || cell?.source === "computed";
  const value = cell?.value ?? null;
  const shown = value === null ? "—" : column.type === "RPE" ? formatRpe(value) : String(value);
  const needsMax = computed && cell?.missingOneRepMax;

  const missing = needsMax && (
    <span className="text-destructive">
      1RM missing
      {editing && row.exerciseId && (
        <Button
          size="sm"
          variant="ghost"
          onClick={() =>
            editing.onSetOneRepMax({ exerciseId: row.exerciseId, exerciseName: row.exerciseName ?? row.exerciseId })
          }
        >
          Set 1RM
        </Button>
      )}
    </span>
  );

  if (!editing) return <span>{needsMax ? missing : shown}</span>;

  const isRpe = column.type === "RPE";
  const autoRpe = isRpe && computed;
  const autoWeight = column.type === "WEIGHT" && bound;

  return (
    <div className="min-w-20">
      {autoRpe || autoWeight ? (
        <p className="flex items-center gap-1">
          {needsMax ? missing : shown}
          <span className="text-xs text-muted-foreground">auto</span>
        </p>
      ) : (
        <div className="flex items-center gap-1">
          {isRpe && <span aria-hidden>@</span>}
          <Input
            type="number"
            className="h-8 w-24"
            aria-label={`${column.name}, row ${rowNumber}`}
            aria-invalid={!!error}
            step={isRpe ? 0.5 : "any"}
            value={value ?? ""}
            onChange={(e) => {
              if (e.target.value === "") return onChange(null);
              const next = Number(e.target.value);
              onChange(isRpe || column.type === "WEIGHT" ? { value: next, source: "manual" } : { value: next });
            }}
          />
        </div>
      )}
      {isRpe && (
        <Button
          size="sm"
          variant="ghost"
          aria-label={`${autoRpe ? "Enter RPE by hand" : "Calculate RPE"}, row ${rowNumber}`}
          onClick={() => {
            if (!autoRpe) return onChange({ value: null, source: "computed" });
            onChange(value === null ? null : { value, source: "manual" });
          }}
        >
          {autoRpe ? "Manual" : "Auto"}
        </Button>
      )}
      {error && !needsMax && <p className="text-destructive">{error}</p>}
    </div>
  );
}
