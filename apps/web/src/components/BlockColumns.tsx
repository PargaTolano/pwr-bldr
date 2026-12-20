import { type Block, COLUMN_TYPES, type Column, type ColumnType } from "@pwr-bldr/shared";
import { Popover as PopoverPrimitive } from "radix-ui";
import { type ReactNode, useState } from "react";
import { columnLabel, type ViewUnits } from "./columnLabel";
import { ColumnDialog } from "./ColumnDialog";
import { ConfirmDialog } from "./ConfirmDialog";
import type { Editing } from "./editing";
import { Icon } from "./Icon";
import { type Sort, SortableList } from "./SortableList";
import { Button } from "./ui/button";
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
 * The "Table columns" menu (FR-022; design "Columns menu (open)"): 300 px, under its button,
 * surface-raised, border, radius 8, padding 4, gap 2, menu shadow. Header ("Table columns" and the
 * hint), column labels ("Column", "Log actual"), then one Column option per column type: shown
 * columns first, in order, with a grip to reorder; "Show" adds or removes a column, its name opens
 * the column dialog to rename it, and "Log actual" makes it feedbackable (adds its Done column).
 * A divider and Ghost "Add column" close the menu. Below 768 px it also holds the block's rounding
 * (research R6).
 */
export function BlockColumns({
  block,
  editing,
  units,
  rounding,
}: {
  block: Block;
  editing: Editing;
  units: ViewUnits;
  rounding?: ReactNode;
}) {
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
  const show = (type: ColumnType, feedbackable = false) =>
    editing.dispatch({ type: "addColumn", ...editing.at, column: { type, name: freeName(block, type), feedbackable } });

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
            align="start"
            sideOffset={2}
            collisionPadding={8}
            data-slot="columns-menu"
            aria-label="Table columns"
            className="z-50 flex w-[300px] flex-col gap-0.5 rounded-md border border-border-color bg-surface-raised p-1 text-text shadow-menu"
          >
            <div className="flex flex-col gap-0.5 p-2">
              <h3 className="text-body-strong text-text">Table columns</h3>
              <p className="text-body-sm text-text-muted">Drag to reorder. Log actual adds a Done column.</p>
            </div>
            <div aria-hidden="true" className="flex py-1 pr-2 pl-[52px]">
              <span className="flex-1 text-caption text-text-muted">Column</span>
              <span className="text-caption text-text-muted">Log actual</span>
            </div>
            <ul className="flex flex-col gap-0.5">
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
                  <li
                    ref={sort?.ref}
                    style={sort?.style}
                    data-slot="column-option"
                    className="flex h-9 items-center gap-2 rounded-sm pr-2 pl-1 has-[[data-slot=drag-handle]:active]:border has-[[data-slot=drag-handle]:active]:border-primary has-[[data-slot=drag-handle]:active]:bg-surface"
                  >
                    {sort?.handle}
                    <Checkbox
                      aria-label={`Show ${column.name}`}
                      checked
                      onCheckedChange={() => setRemovingColumn(column)}
                    />
                    <button
                      type="button"
                      aria-label={`Rename column ${column.name}`}
                      title={column.name}
                      className="min-w-0 flex-1 truncate rounded-sm text-left text-body text-text outline-none hover:underline focus-visible:ring-2 focus-visible:ring-focus"
                      onClick={() => setColumnDialog({ column })}
                    >
                      {columnLabel(column, units)}
                    </button>
                    <ToggleSwitch
                      aria-label={`Log actual ${column.name}`}
                      checked={!!column.feedbackable}
                      onCheckedChange={(checked) => update(column, { feedbackable: checked })}
                    />
                  </li>
                )}
              </SortableList>
              {COLUMN_TYPES.filter((type) => !block.columns.some((c) => c.type === type)).map((type) => (
                <li key={type} data-slot="column-option" className="flex h-9 items-center gap-2 rounded-sm pr-2 pl-1">
                  {/* Hidden columns have no place to move to: the grip's space stays empty. */}
                  <span aria-hidden="true" className="size-4 shrink-0" />
                  <Checkbox aria-label={`Show ${DEFAULT_NAMES[type]}`} checked={false} onCheckedChange={() => show(type)} />
                  <span className="min-w-0 flex-1 truncate text-body text-text-muted">{DEFAULT_NAMES[type]}</span>
                  <ToggleSwitch
                    aria-label={`Log actual ${DEFAULT_NAMES[type]}`}
                    checked={false}
                    onCheckedChange={(checked) => checked && show(type, true)}
                  />
                </li>
              ))}
            </ul>
            {rounding && (
              <div className="flex h-9 items-center gap-2 pr-2 pl-[52px] md:hidden">
                <span className="flex-1 text-body text-text">Rounding</span>
                {rounding}
              </div>
            )}
            <div aria-hidden="true" className="h-px bg-border-color" />
            <div className="flex">
              <Button
                variant="ghost"
                disabled={block.columns.length >= COLUMN_TYPES.length}
                onClick={() => setColumnDialog({})}
              >
                <Icon.Plus />
                Add column
              </Button>
            </div>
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
