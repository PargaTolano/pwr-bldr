import { zodResolver } from "@hookform/resolvers/zod";
import { createProgramInput } from "@pwr-bldr/shared";
import { useId } from "react";
import { useForm } from "react-hook-form";
import { useCreateProgram } from "../api/programs";
import { friendlyMessage } from "../lib/errorMessages";
import { Button } from "./ui/button";
import { Modal } from "./Modal";
import { Field } from "./Field";
import { Input } from "./ui/input";
import { NativeSelect } from "./ui/native-select";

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
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId} disabled={create.isPending}>
            Create program
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        className="space-y-4"
        onSubmit={form.handleSubmit((values) => create.mutate(values, { onSuccess: onClose }))}
      >
        <Field label="Name" error={form.formState.errors.name?.message}>
          {(props) => <Input {...props} {...form.register("name")} />}
        </Field>
        <Field label="Units">
          {(props) => (
            <NativeSelect {...props} {...form.register("unitSystem")}>
              <option value="METRIC">Metric (kg)</option>
              <option value="IMPERIAL">Imperial (lbs)</option>
            </NativeSelect>
          )}
        </Field>
        <Field label="Day labels">
          {(props) => (
            <NativeSelect {...props} {...form.register("dayLabeling")}>
              <option value="NUMBERED">Numbered (Day 1, Day 2)</option>
              <option value="WEEKDAYS">Weekdays</option>
            </NativeSelect>
          )}
        </Field>
        {create.error && (
          <p role="alert" className="text-body text-danger">
            {friendlyMessage(create.error, "create the program")}
          </p>
        )}
      </form>
    </Modal>
  );
}
