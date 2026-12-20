import { zodResolver } from "@hookform/resolvers/zod";
import { type Block, COLUMN_TYPES, type Column, type ColumnType, columnSchema } from "@pwr-bldr/shared";
import { useId, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { type ColumnInput, keepsValue } from "../lib/draftReducer";
import { ConfirmDialog } from "./ConfirmDialog";
import { Button } from "./ui/button";
import { Checkbox } from "./ui/checkbox";
import { Label } from "./ui/label";
import { Modal } from "./Modal";
import { Field } from "./Field";
import { Input } from "./ui/input";
import { NativeSelect } from "./ui/native-select";

export const COLUMN_TYPE_NAMES: Record<ColumnType, string> = {
  REPS: "Reps",
  WEIGHT: "Weight",
  PERCENTAGE: "Percentage of 1RM",
  RPE: "RPE (1–10)",
  RIR: "RIR",
  TIME: "Time (m:ss)",
  DISTANCE: "Distance",
  POWER: "Power (W)",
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
  const types = COLUMN_TYPES.filter((t) => !used.has(t));
  const takenNames = new Set(others.map((c) => c.name.trim().toLowerCase()));
  const [pending, setPending] = useState<ColumnInput | null>(null);

  const schema = columnSchema.pick({ name: true, type: true, feedbackable: true }).extend({
    name: columnSchema.shape.name.refine(
      (name) => !takenNames.has(name.toLowerCase()),
      "Column names must be unique in the block.",
    ),
  });
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: {
      name: column?.name ?? "",
      type: column?.type ?? types[0] ?? "REPS",
      feedbackable: column?.feedbackable ?? false,
    },
  });

  const formId = useId();

  const finish = (input: ColumnInput) => {
    onSubmit(input);
    onClose();
  };

  const submit = form.handleSubmit((values) => {
    const input: ColumnInput = values;
    const loses =
      column &&
      values.type !== column.type &&
      block.exercises.flatMap((exercise) => exercise.sets).some((set) => {
        const cell = set.values[column.clientId];
        return cell && !keepsValue(values.type, cell);
      });
    if (loses) setPending(input);
    else finish(input);
  });

  return (
    <Modal
      open
      onClose={onClose}
      title={column ? "Edit column" : "Add column"}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId}>
            {column ? "Apply" : "Add column"}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate className="flex flex-col gap-4" onSubmit={submit}>
        <Field label="Column name" error={form.formState.errors.name?.message}>
          {(props) => <Input {...props} {...form.register("name")} />}
        </Field>
        <Field label="Data type">
          {(props) => (
            <NativeSelect {...props} className="w-full" {...form.register("type")}>
              {types.map((option) => (
                <option key={option} value={option}>
                  {COLUMN_TYPE_NAMES[option]}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        <Controller
          control={form.control}
          name="feedbackable"
          render={({ field }) => (
            <div className="flex items-start gap-2">
              <Checkbox
                id="column-feedbackable"
                checked={!!field.value}
                onCheckedChange={(checked) => field.onChange(checked === true)}
                aria-describedby="column-feedbackable-hint"
              />
              <div className="space-y-0.5">
                <Label htmlFor="column-feedbackable">Feedbackable</Label>
                <p id="column-feedbackable-hint" className="text-body-sm text-text-muted">
                  Trainees can record what they performed in this column.
                </p>
              </div>
            </div>
          )}
        />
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
