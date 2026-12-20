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
import { useForm, useWatch } from "react-hook-form";
import { ApiError } from "../api/client";
import { useCreateExercise } from "../api/exercises";
import { friendlyMessage } from "../lib/errorMessages";
import { Field } from "./Field";
import { Icon } from "./Icon";
import { ImageChooser } from "./ImageChooser";
import { Modal } from "./Modal";
import { ReauthDialog } from "./ReauthDialog";
import { Button } from "./ui/button";
import { Chip } from "./ui/chip";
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

const capitalize = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);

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
  const chosen = {
    primaryMuscles: useWatch({ control: form.control, name: "primaryMuscles" }),
    secondaryMuscles: useWatch({ control: form.control, name: "secondaryMuscles" }),
  };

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
      classNames={{ body: "gap-5", footer: "rounded-none" }}
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId} disabled={create.isPending}>
            <Icon.Plus />
            Create exercise
          </Button>
        </>
      }
    >
      <form id={formId} noValidate className="flex flex-col gap-5" onSubmit={send}>
        <div className="flex flex-col gap-4">
          <Field label="Name" error={errors.name?.message}>
            {(props) => <Input {...props} {...form.register("name")} data-autofocus />}
          </Field>
          <Field label="Instructions" error={errors.instructions?.message}>
            {(props) => (
              <Textarea
                {...props}
                {...form.register("instructions")}
                placeholder="One step per line"
                className="h-24 field-sizing-fixed resize-none p-3 text-text-muted"
              />
            )}
          </Field>
        </div>
        <div className="flex flex-col gap-3">
          <h3 className="text-caption text-text-muted uppercase">Details</h3>
          <div className="grid gap-3 sm:grid-cols-2">
            {SELECTS.map(([name, label, options]) => (
              <Field key={name} label={label} error={errors[name]?.message}>
                {(props) => (
                  <NativeSelect {...props} {...form.register(name)} className="w-full">
                    <option value="">Not set</option>
                    {options.map((option) => (
                      <option key={option} value={option}>
                        {capitalize(option)}
                      </option>
                    ))}
                  </NativeSelect>
                )}
              </Field>
            ))}
          </div>
        </div>
        {MUSCLE_GROUPS.map(([name, legend]) => (
          <div key={name} role="group" aria-labelledby={`${formId}-${name}`} className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span id={`${formId}-${name}`} className="text-label text-text">
                {legend}
              </span>
              <span className="text-caption text-primary">{chosen[name].length} selected</span>
            </div>
            <div className="flex flex-wrap gap-2">
              {MUSCLES.map((muscle) => (
                <Chip
                  key={muscle}
                  selected={chosen[name].includes(muscle)}
                  onClick={() =>
                    form.setValue(
                      name,
                      chosen[name].includes(muscle)
                        ? chosen[name].filter((other) => other !== muscle)
                        : [...chosen[name], muscle],
                    )
                  }
                >
                  {muscle}
                </Chip>
              ))}
            </div>
          </div>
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
