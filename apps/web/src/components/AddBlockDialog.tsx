import { zodResolver } from "@hookform/resolvers/zod";
import { blockSchema } from "@pwr-bldr/shared";
import { useId } from "react";
import { useForm } from "react-hook-form";
import { Button } from "./ui/button";
import { Modal } from "./Modal";
import { Field } from "./Field";
import { Input } from "./ui/input";
import { Textarea } from "./ui/textarea";

const schema = blockSchema.pick({ title: true, description: true });

interface Props {
  onClose: () => void;
  onAdd: (title: string, description?: string) => void;
}

export function AddBlockDialog({ onClose, onAdd }: Props) {
  const form = useForm({
    resolver: zodResolver(schema),
    defaultValues: { title: "", description: "" },
  });
  const { errors } = form.formState;
  const formId = useId();

  return (
    <Modal
      open
      onClose={onClose}
      title="Add block"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId}>
            Add block
          </Button>
        </>
      }
    >
      <form
        id={formId}
        noValidate
        className="flex flex-col gap-4"
        onSubmit={form.handleSubmit(({ title, description }) => {
          onAdd(title, description ?? undefined);
          onClose();
        })}
      >
        <Field label="Title" error={errors.title?.message}>
          {(props) => <Input {...props} {...form.register("title")} />}
        </Field>
        <Field label="Description (optional)" error={errors.description?.message}>
          {(props) => <Textarea {...props} {...form.register("description")} />}
        </Field>
      </form>
    </Modal>
  );
}
