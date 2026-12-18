import {
  CATEGORIES,
  createExerciseInput,
  EQUIPMENT,
  FORCES,
  LEVELS,
  MECHANICS,
  MUSCLES,
} from "@pwr-bldr/shared";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { ApiError } from "../api/client";
import { useCreateExercise } from "../api/exercises";
import { friendlyMessage } from "../lib/errorMessages";
import { Field } from "./Field";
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
    <Modal open onClose={onClose} title="Create exercise">
      <form noValidate className="space-y-4" onSubmit={send}>
        <Field label="Name" error={errors.name?.message}>
          {(props) => <Input {...props} {...form.register("name")} />}
        </Field>
        <Field label="Instructions (one step per line)" error={errors.instructions?.message}>
          {(props) => <Textarea {...props} {...form.register("instructions")} />}
        </Field>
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
          <fieldset key={name} className="rounded-md border border-border p-3">
            <legend className="px-1 text-body">{legend}</legend>
            <div className="grid grid-cols-2 gap-1 sm:grid-cols-3">
              {MUSCLES.map((muscle) => (
                <label key={muscle} className="flex items-center gap-2 text-body">
                  <input type="checkbox" value={muscle} {...form.register(name)} />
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
        <Button type="submit" disabled={create.isPending}>
          Create
        </Button>
      </form>
      {/* Outside the form, so logging in does not submit it. */}
      {reauth && <ReauthDialog onClose={() => setReauth(false)} onSuccess={() => void send()} />}
    </Modal>
  );
}
