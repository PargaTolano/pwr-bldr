import {
  type Block,
  type BlockExercise,
  type Cell,
  type Column,
  type ExerciseSet,
  formatRpe,
  type UnitSystem,
} from "@pwr-bldr/shared";
import type { ExerciseAt } from "../lib/draftReducer";
import { columnLabel } from "./columnLabel";
import type { Editing } from "./editing";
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

  return (
    <div className="space-y-2">
      {exercise.sets.length === 0 ? (
        <p className="text-sm text-muted-foreground">No sets yet.</p>
      ) : (
        <Table aria-label={`Sets of ${name}`} className="w-full text-left text-sm">
          <TableHeader>
            <TableRow className="border-b border-border text-muted-foreground">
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
                return (
                  <TableRow ref={sort?.ref} style={sort?.style} className="border-b border-border">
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
                          bound={!!column.boundPercentageColumnClientId && set.values[column.boundPercentageColumnClientId] !== undefined}
                          editing={editing}
                          error={editing?.errors[`${errorAt}${column.clientId}`]}
                          onChange={(cell) =>
                            at && editing?.dispatch({ type: "setCell", ...at, set: s, columnId: column.clientId, cell })
                          }
                        />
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
  bound,
  editing,
  error,
  onChange,
}: {
  set: ExerciseSet;
  setNumber: number;
  exercise: BlockExercise;
  column: Column;
  /** A weight bound to a percentage that this set has. */
  bound: boolean;
  editing?: Editing;
  error?: string;
  onChange: (cell: Cell | null) => void;
}) {
  const cell = set.values[column.clientId];
  const computed = bound || cell?.source === "computed";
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
            aria-label={`${column.name}, ${of}`}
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
          aria-label={`${autoRpe ? "Enter RPE by hand" : "Calculate RPE"}, ${of}`}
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
