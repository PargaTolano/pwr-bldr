import {
  CATEGORIES,
  createExerciseInput,
  EQUIPMENT,
  FORCES,
  LEVELS,
  MECHANICS,
  MUSCLES,
} from "@pwr-bldr/shared";
import { useId, useState } from "react";
import { useForm } from "react-hook-form";
import { ApiError } from "../api/client";
import { useCreateExercise } from "../api/exercises";
import { friendlyMessage } from "../lib/errorMessages";
import { Field } from "./Field";
import { Icon } from "./Icon";
import { ImageChooser } from "./ImageChooser";
import { Modal } from "./Modal";
import { ReauthDialog } from "./ReauthDialog";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { NativeSelect } from "./ui/native-select";
import { Textarea } from "./ui/textarea";

const SELECTS = [
  ["equipment", "Equipment", EQUIPMENT],
  ["category", "Category", CATEGORIES],
  ["level", "Level", LEVELS],
  ["force", "Force", FORCES],
  ["mechanic", "Mechanic", MECHANICS],
] as const;

const MUSCLE_GROUPS = [
  ["primaryMuscles", "Primary muscles"],
  ["secondaryMuscles", "Secondary muscles"],
] as const;

interface Values {
  name: string;
  instructions: string;
  equipment: string;
  category: string;
  level: string;
  force: string;
  mechanic: string;
  primaryMuscles: string[];
  secondaryMuscles: string[];
}

interface Props {
  onClose: () => void;
  onCreated: (id: string, name: string) => void;
}

export function CreateExerciseDialog({ onClose, onCreated }: Props) {
  const form = useForm<Values>({
    defaultValues: {
      name: "",
      instructions: "",
      equipment: "",
      category: "",
      level: "",
      force: "",
      mechanic: "",
      primaryMuscles: [],
      secondaryMuscles: [],
    },
  });
  const create = useCreateExercise();
  const [images, setImages] = useState<File[]>([]);
  const [imageError, setImageError] = useState<string>();
  const [failure, setFailure] = useState<string>();
  const [reauth, setReauth] = useState(false);
  const errors = form.formState.errors;
  const formId = useId();

  const send = form.handleSubmit((values) => {
    setFailure(undefined);
    setReauth(false);
    const parsed = createExerciseInput.safeParse({
      ...values,
      instructions: values.instructions.split("\n").map((step) => step.trim()).filter(Boolean),
      ...Object.fromEntries(SELECTS.map(([field]) => [field, values[field] || null])),
    });
    if (!parsed.success) {
      // Reversed so that a field shows its first message.
      for (const issue of parsed.error.issues.toReversed()) {
        form.setError(issue.path[0] as keyof Values, { message: issue.message });
      }
      return;
    }
    create.mutate(
      { input: parsed.data, images },
      {
        onSuccess: (exercise) => onCreated(exercise.id, exercise.name),
        onError: (error) => {
          if (error instanceof ApiError && error.status === 401) return setReauth(true);
          const fields = error instanceof ApiError ? error.fieldErrors : undefined;
          if (fields?.name) form.setError("name", { message: fields.name[0] });
          setImageError(fields?.images?.[0]);
          setFailure(friendlyMessage(error, "create the exercise"));
        },
      },
    );
  });

  return (
    <Modal
      open
      onClose={onClose}
      title="Create exercise"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId} disabled={create.isPending}>
            Create
          </Button>
        </>
      }
    >
      <form id={formId} noValidate className="space-y-4" onSubmit={send}>
        <h3 className="text-h3 text-text">Basics</h3>
        <Field label="Name" error={errors.name?.message}>
          {(props) => <Input {...props} {...form.register("name")} />}
        </Field>
        <Field label="Instructions (one step per line)" error={errors.instructions?.message}>
          {(props) => <Textarea {...props} {...form.register("instructions")} />}
        </Field>
        <h3 className="text-h3 text-text">Attributes</h3>
        <div className="grid gap-3 sm:grid-cols-2">
          {SELECTS.map(([name, label, options]) => (
            <Field key={name} label={label} error={errors[name]?.message}>
              {(props) => (
                <NativeSelect {...props} {...form.register(name)}>
                  <option value="">Not set</option>
                  {options.map((option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ))}
                </NativeSelect>
              )}
            </Field>
          ))}
        </div>
        {MUSCLE_GROUPS.map(([name, legend]) => (
          <fieldset key={name}>
            <legend className="mb-2 text-h3 text-text">{legend}</legend>
            <div className="flex flex-wrap gap-2">
              {MUSCLES.map((muscle) => (
                <label
                  key={muscle}
                  className="group relative flex h-7 cursor-pointer items-center gap-1 rounded-full border border-border-color bg-surface-raised px-2.5 text-label text-text has-[:checked]:border-primary has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-focus [@media(pointer:coarse)]:h-11"
                >
                  <input type="checkbox" className="sr-only" value={muscle} {...form.register(name)} />
                  <Icon.Check className="hidden group-has-[:checked]:block" />
                  {muscle}
                </label>
              ))}
            </div>
          </fieldset>
        ))}
        <ImageChooser images={images} onChange={setImages} error={imageError} onError={setImageError} />
        {failure && (
          <p role="alert" className="text-body text-danger">
            {failure}
          </p>
        )}
      </form>
      {/* Outside the form, so logging in does not submit it. */}
      {reauth && <ReauthDialog onClose={() => setReauth(false)} onSuccess={() => void send()} />}
    </Modal>
  );
}
