import { zodResolver } from "@hookform/resolvers/zod";
import { type Block, COLUMN_TYPES, type Column, type ColumnType, columnSchema } from "@pwr-bldr/shared";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { type ColumnInput, keepsValue } from "../lib/draftReducer";
import { ConfirmDialog } from "./ConfirmDialog";
import { Button } from "./ui/button";
import { Modal } from "./Modal";
import { Field } from "./Field";
import { Input } from "./ui/input";
import { NativeSelect } from "./ui/native-select";

export const COLUMN_TYPE_NAMES: Record<ColumnType, string> = {
  EXERCISE: "Exercise",
  SETS: "Sets",
  REPS: "Reps",
  WEIGHT: "Weight",
  PERCENTAGE: "Percentage of 1RM",
  RPE: "RPE (1–10)",
  RIR: "RIR",
};

interface Props {
  block: Block;
  /** The column being edited, or undefined when adding one. */
  column?: Column;
  onClose: () => void;
  onSubmit: (input: ColumnInput) => void;
}

export function ColumnDialog({ block, column, onClose, onSubmit }: Props) {
  const others = block.columns.filter((c) => c.clientId !== column?.clientId);
  const used = new Set(others.map((c) => c.type));
  const types = column?.type === "EXERCISE" ? ["EXERCISE" as const] : COLUMN_TYPES.filter((t) => !used.has(t));
  const percentage = others.find((c) => c.type === "PERCENTAGE");
  const takenNames = new Set(others.map((c) => c.name.trim().toLowerCase()));
  const [pending, setPending] = useState<ColumnInput | null>(null);

  const schema = columnSchema.pick({ name: true, type: true }).extend({
    name: columnSchema.shape.name.refine(
      (name) => !takenNames.has(name.toLowerCase()),
      "Column names must be unique in the block.",
    ),
  });
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { name: column?.name ?? "", type: column?.type ?? types[0] ?? "SETS" },
  });
  const [bound, setBound] = useState(!!column?.boundPercentageColumnClientId);
  const type = form.watch("type");

  const finish = (input: ColumnInput) => {
    onSubmit(input);
    onClose();
  };

  const submit = form.handleSubmit((values) => {
    const input: ColumnInput = {
      ...values,
      boundPercentageColumnClientId:
        values.type === "WEIGHT" && bound ? (percentage?.clientId ?? null) : null,
    };
    const loses =
      column &&
      values.type !== column.type &&
      block.rows.some((row) => {
        const cell = row.values[column.clientId];
        return cell && !keepsValue(values.type, cell);
      });
    if (loses) setPending(input);
    else finish(input);
  });

  return (
    <Modal open onClose={onClose} title={column ? "Edit column" : "Add column"}>
      <form noValidate className="space-y-4" onSubmit={submit}>
        <Field label="Column name" error={form.formState.errors.name?.message}>
          {(props) => <Input {...props} {...form.register("name")} />}
        </Field>
        <Field label="Data type">
          {(props) => (
            <NativeSelect {...props} {...form.register("type")}>
              {types.map((option) => (
                <option key={option} value={option}>
                  {COLUMN_TYPE_NAMES[option]}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        {type === "WEIGHT" && percentage && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={bound} onChange={(e) => setBound(e.target.checked)} />
            Calculate from “{percentage.name}” and the 1RM
          </label>
        )}
        <Button type="submit">{column ? "Apply" : "Add column"}</Button>
      </form>
      <ConfirmDialog
        open={pending !== null}
        title="Clear values?"
        description="Some values in this column are not valid for the new type and will be cleared."
        confirmLabel="Change type"
        onCancel={() => setPending(null)}
        onConfirm={() => pending && finish(pending)}
      />
    </Modal>
  );
}
