import { zodResolver } from "@hookform/resolvers/zod";
import { blockSchema } from "@pwr-bldr/shared";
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

  return (
    <Modal open onClose={onClose} title="Add new block">
      <form
        noValidate
        className="space-y-4"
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
        <Button type="submit">Add block</Button>
      </form>
    </Modal>
  );
}
