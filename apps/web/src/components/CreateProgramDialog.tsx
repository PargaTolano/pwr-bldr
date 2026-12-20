import { zodResolver } from "@hookform/resolvers/zod";
import { createProgramInput } from "@pwr-bldr/shared";
import { useId } from "react";
import { Controller, useForm } from "react-hook-form";
import { useCreateProgram } from "../api/programs";
import { friendlyMessage } from "../lib/errorMessages";
import { Button } from "./ui/button";
import { Modal } from "./Modal";
import { Field } from "./Field";
import { Icon } from "./Icon";
import { Input } from "./ui/input";
import { SelectMenu } from "./ui/select-menu";

const SELECTS = [
  [
    "unitSystem",
    "Units",
    [
      ["METRIC", "Metric (kg)"],
      ["IMPERIAL", "Imperial (lbs)"],
    ],
  ],
  [
    "dayLabeling",
    "Day labels",
    [
      ["NUMBERED", "Numbered (Day 1, Day 2)"],
      ["WEEKDAYS", "Weekdays (Mon, Tue)"],
    ],
  ],
] as const;

export function CreateProgramDialog({ onClose }: { onClose: () => void }) {
  const create = useCreateProgram();
  const form = useForm({
    resolver: zodResolver(createProgramInput),
    defaultValues: { name: "", unitSystem: "METRIC", dayLabeling: "NUMBERED" },
  });

  const formId = useId();

  return (
    <Modal
      open
      onClose={onClose}
      title="New program"
      description="You can change everything later."
      width="narrow"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId} disabled={create.isPending}>
            <Icon.Plus />
            Create program
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit((values) => create.mutate(values, { onSuccess: onClose }))}
      >
        <Field label="Name" error={form.formState.errors.name?.message}>
          {(props) => <Input {...props} {...form.register("name")} data-autofocus />}
        </Field>
        <div className="grid gap-3 sm:grid-cols-2">
          {SELECTS.map(([name, label, options]) => (
            <Field key={name} label={label}>
              {(props) => (
                <Controller
                  control={form.control}
                  name={name}
                  render={({ field }) => (
                    <SelectMenu {...props} options={options} value={field.value ?? ""} onValueChange={field.onChange} />
                  )}
                />
              )}
            </Field>
          ))}
        </div>
        {create.error && (
          <p role="alert" className="text-body text-danger">
            {friendlyMessage(create.error, "create the program")}
          </p>
        )}
      </form>
    </Modal>
  );
}
