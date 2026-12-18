import { type Block, COLUMN_TYPES, type Column, type UnitSystem } from "@pwr-bldr/shared";
import { Popover as PopoverPrimitive } from "radix-ui";
import { useState } from "react";
import { useUnits } from "../lib/displayPreferences";
import { columnLabel } from "./columnLabel";
import { ColumnDialog } from "./ColumnDialog";
import { ConfirmDialog } from "./ConfirmDialog";
import type { Editing } from "./editing";
import { Icon } from "./Icon";
import { Button } from "./ui/button";
import { ToggleSwitch } from "./ui/toggle-switch";

/**
 * The "Table columns" menu (FR-022). Lists each column of the block with its reorder, edit and remove
 * actions, and a "Log actual" switch that makes it feedbackable (adds its Done column).
 */
export function BlockColumns({ block, unitSystem, editing }: { block: Block; unitSystem: UnitSystem; editing: Editing }) {
  const units = useUnits(unitSystem);
  const [open, setOpen] = useState(false);
  const [columnDialog, setColumnDialog] = useState<{ column?: Column } | null>(null);
  const [removingColumn, setRemovingColumn] = useState<Column | null>(null);
  const update = (column: Column, patch: Partial<Pick<Column, "feedbackable">>) =>
    editing.dispatch({
      type: "updateColumn",
      ...editing.at,
      columnId: column.clientId,
      column: { name: column.name, type: column.type, feedbackable: column.feedbackable, ...patch },
    });

  return (
    <>
      <PopoverPrimitive.Root open={open} onOpenChange={setOpen}>
        <PopoverPrimitive.Trigger asChild>
          <Button variant="secondary" size="sm" aria-label="Table columns">
            <Icon.Columns2 />
            <span className="max-md:sr-only">Columns</span>
          </Button>
        </PopoverPrimitive.Trigger>
        <PopoverPrimitive.Portal>
          <PopoverPrimitive.Content
            align="end"
            sideOffset={4}
            className="z-50 w-[300px] rounded-md border border-border-color bg-surface-raised p-3 text-text shadow-menu"
          >
            <h3 className="text-h3">Table columns</h3>
            <p className="mt-1 text-body-sm text-text-muted">Log actual adds a Done column.</p>
            <ul className="mt-3 flex flex-col gap-2">
              {block.columns.map((column, index) => (
                <li key={column.clientId} className="flex items-center gap-2">
                  <span className="min-w-0 flex-1 truncate text-body">{columnLabel(column, units)}</span>
                  <span className="text-label text-text-muted">Log actual</span>
                  <ToggleSwitch
                    aria-label={`Log actual ${column.name}`}
                    checked={!!column.feedbackable}
                    onCheckedChange={(checked) => update(column, { feedbackable: checked })}
                  />
                  <Button size="icon-sm" variant="ghost" aria-label={`Edit column ${column.name}`} onClick={() => setColumnDialog({ column })}>
                    <Icon.Pencil />
                  </Button>
                  <Button size="icon-sm" variant="ghost" aria-label={`Move column ${column.name} left`} disabled={index === 0} onClick={() => editing.dispatch({ type: "moveColumn", ...editing.at, columnId: column.clientId, offset: -1 })}>
                    <Icon.ArrowLeft />
                  </Button>
                  <Button size="icon-sm" variant="ghost" aria-label={`Move column ${column.name} right`} disabled={index === block.columns.length - 1} onClick={() => editing.dispatch({ type: "moveColumn", ...editing.at, columnId: column.clientId, offset: 1 })}>
                    <Icon.ArrowRight />
                  </Button>
                  <Button size="icon-sm" variant="danger" aria-label={`Remove column ${column.name}`} onClick={() => setRemovingColumn(column)}>
                    <Icon.Trash2 />
                  </Button>
                </li>
              ))}
            </ul>
            <Button className="mt-3" variant="secondary" size="sm" disabled={block.columns.length >= COLUMN_TYPES.length} onClick={() => setColumnDialog({})}>
              <Icon.Plus />
              Add column
            </Button>
          </PopoverPrimitive.Content>
        </PopoverPrimitive.Portal>
      </PopoverPrimitive.Root>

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
    </>
  );
}
