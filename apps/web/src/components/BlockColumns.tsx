import { type Block, COLUMN_TYPES, type Column, type UnitSystem } from "@pwr-bldr/shared";
import { useState } from "react";
import { useUnits } from "../lib/displayPreferences";
import { columnLabel } from "./columnLabel";
import { ColumnDialog } from "./ColumnDialog";
import { ConfirmDialog } from "./ConfirmDialog";
import type { Editing } from "./editing";
import { Button } from "./ui/button";

/** The columns shared by every set table in a block. */
export function BlockColumns({ block, unitSystem, editing }: { block: Block; unitSystem: UnitSystem; editing: Editing }) {
  const units = useUnits(unitSystem);
  const [columnDialog, setColumnDialog] = useState<{ column?: Column } | null>(null);
  const [removingColumn, setRemovingColumn] = useState<Column | null>(null);

  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-muted-foreground">Columns:</span>
      {block.columns.map((column, index) => (
        <span key={column.clientId} className="flex items-center rounded-md border border-border pl-2">
          {columnLabel(column, units)}
          {column.feedbackable && (
            <span className="ml-1 rounded bg-muted px-1 text-xs text-muted-foreground">feedback</span>
          )}
          <Button size="sm" variant="ghost" aria-label={`Edit column ${column.name}`} onClick={() => setColumnDialog({ column })}>
            ✎
          </Button>
          <Button size="sm" variant="ghost" aria-label={`Move column ${column.name} left`} disabled={index === 0} onClick={() => editing.dispatch({ type: "moveColumn", ...editing.at, columnId: column.clientId, offset: -1 })}>
            ←
          </Button>
          <Button size="sm" variant="ghost" aria-label={`Move column ${column.name} right`} disabled={index === block.columns.length - 1} onClick={() => editing.dispatch({ type: "moveColumn", ...editing.at, columnId: column.clientId, offset: 1 })}>
            →
          </Button>
          <Button size="sm" variant="ghost" aria-label={`Remove column ${column.name}`} onClick={() => setRemovingColumn(column)}>
            ✕
          </Button>
        </span>
      ))}
      <Button size="sm" variant="outline" disabled={block.columns.length >= COLUMN_TYPES.length} onClick={() => setColumnDialog({})}>
        Add column
      </Button>

      {columnDialog && (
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
            editing.dispatch({ type: "removeColumn", ...editing.at, columnId: removingColumn.clientId });
          }
          setRemovingColumn(null);
        }}
      />
    </div>
  );
}
