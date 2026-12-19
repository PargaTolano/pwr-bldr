import { type Block, COLUMN_TYPES, type Column, type ColumnType } from "@pwr-bldr/shared";
import { Popover as PopoverPrimitive } from "radix-ui";
import { useState } from "react";
import { ColumnDialog } from "./ColumnDialog";
import { ConfirmDialog } from "./ConfirmDialog";
import type { Editing } from "./editing";
import { Icon } from "./Icon";
import { type Sort, SortableList } from "./SortableList";
import { Button } from "./ui/button";
import { IconButton } from "./ui/icon-button";
import { Checkbox } from "./ui/checkbox";
import { ToggleSwitch } from "./ui/toggle-switch";

/** The name a column gets when it is shown from the menu. */
const DEFAULT_NAMES: Record<ColumnType, string> = {
  REPS: "Reps",
  WEIGHT: "Weight",
  PERCENTAGE: "%1RM",
  RPE: "RPE",
  RIR: "RIR",
  TIME: "Time",
  DISTANCE: "Distance",
  POWER: "Power",
};

/** A default name that no other column of the block already has. */
function freeName(block: Block, type: ColumnType) {
  const taken = new Set(block.columns.map((c) => c.name.trim().toLowerCase()));
  let name = DEFAULT_NAMES[type];
  for (let n = 2; taken.has(name.toLowerCase()); n++) name = `${DEFAULT_NAMES[type]} ${n}`;
  return name;
}

/**
 * The "Table columns" menu (FR-022). One row per column type: "Show" adds or removes the column, shown
 * columns are reordered by dragging, and "Log actual" makes one feedbackable (adds its Done column).
 */
export function BlockColumns({ block, editing }: { block: Block; editing: Editing }) {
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
          <Button variant="secondary" aria-label="Table columns">
            <Icon.Columns />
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
            <p className="mt-1 text-body-sm text-text-muted">Drag to reorder. Log actual adds a Done column.</p>
            <ul className="mt-3 flex flex-col gap-2">
              <SortableList
                items={block.columns.map((column) => ({ ...column, id: column.clientId }))}
                onMove={(from, to) => {
                  const column = block.columns[from];
                  if (column) {
                    editing.dispatch({ type: "moveColumn", ...editing.at, columnId: column.clientId, offset: to - from });
                  }
                }}
                label={(column) => `column ${column.name}`}
              >
                {(column, _, sort?: Sort) => (
                  <li ref={sort?.ref} style={sort?.style} className="flex items-center gap-2">
                    {sort?.handle}
                    <Checkbox
                      aria-label={`Show ${column.name}`}
                      checked
                      onCheckedChange={() => setRemovingColumn(column)}
                    />
                    <span className="min-w-0 flex-1 truncate text-body" title={column.name}>
                      {column.name}
                    </span>
                    <span className="text-label text-text-muted">Log actual</span>
                    <ToggleSwitch
                      aria-label={`Log actual ${column.name}`}
                      checked={!!column.feedbackable}
                      onCheckedChange={(checked) => update(column, { feedbackable: checked })}
                    />
                    <IconButton aria-label={`Edit column ${column.name}`} onClick={() => setColumnDialog({ column })}>
                      <Icon.Note />
                    </IconButton>
                  </li>
                )}
              </SortableList>
              {COLUMN_TYPES.filter((type) => !block.columns.some((c) => c.type === type)).map((type) => (
                // The left padding stands in for the drag handle of the shown rows.
                <li key={type} className="flex items-center gap-2 pl-9">
                  <Checkbox
                    aria-label={`Show ${DEFAULT_NAMES[type]}`}
                    checked={false}
                    onCheckedChange={() =>
                      editing.dispatch({ type: "addColumn", ...editing.at, column: { type, name: freeName(block, type), feedbackable: false } })
                    }
                  />
                  <span className="text-body text-text-muted">{DEFAULT_NAMES[type]}</span>
                </li>
              ))}
            </ul>
            <Button className="mt-3" variant="secondary" disabled={block.columns.length >= COLUMN_TYPES.length} onClick={() => setColumnDialog({})}>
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
