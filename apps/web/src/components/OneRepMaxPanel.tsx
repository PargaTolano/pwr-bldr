import {
  type OneRepMax,
  oneRepMaxInput,
  type OneRepMaxResponse,
  oneRepMaxSchema,
  type ProgramContent,
  type WeightUnit,
} from "@pwr-bldr/shared";
import { useState } from "react";
import { ExercisePicker } from "./ExercisePicker";
import { api } from "../api/client";
import { friendlyMessage } from "../lib/errorMessages";
import { useUnits } from "../lib/displayPreferences";
import { formatWeight, parseWeight } from "../lib/weightDisplay";
import { Button } from "./ui/button";
import { IconButton } from "./ui/icon-button";
import { Modal } from "./Modal";
import { Field } from "./Field";
import { Input } from "./ui/input";
import { Icon } from "./Icon";
import { cn } from "@/lib/cn";

export interface ExerciseRef {
  exerciseId: string;
  exerciseName: string;
}

/** Every exercise the program uses, in program order, then those with only a 1RM. */
function programExercises(program: ProgramContent): ExerciseRef[] {
  const names = new Map<string, string>();
  const used = program.weeks.flatMap((w) => w.days).flatMap((d) => d.blocks).flatMap((b) => b.exercises);
  for (const item of [...used, ...program.oneRepMaxes]) {
    if (item.exerciseId && !names.has(item.exerciseId)) names.set(item.exerciseId, item.exerciseName ?? item.exerciseId);
  }
  return [...names].map(([exerciseId, exerciseName]) => ({ exerciseId, exerciseName }));
}

interface Props {
  program: ProgramContent;
  editing: boolean;
  /** The exercise whose 1RM is being set, controlled by the page. */
  target: ExerciseRef | null;
  onTarget: (target: ExerciseRef | null) => void;
  onSet: (oneRepMax: OneRepMax) => void;
  onRemove: (exerciseId: string) => void;
}

/**
 * The 1RM panel (FR-017; design "1RM"): card with padding 16 (12 below 768 px), gap 12. Header:
 * "1RM" Heading 3, hint, and Ghost "Add lift" while editing. Lifts: 4 columns (one below 768 px),
 * gap 8; each pill shows the exercise and its value, or "not set" (research R6). While editing a
 * pill opens the 1RM dialog, and on hover or focus shows the drawn Hover state with a remove icon.
 */
export function OneRepMaxPanel({ program, editing, target, onTarget, onSet, onRemove }: Props) {
  const [adding, setAdding] = useState(false);
  const exercises = programExercises(program);
  const unit = useUnits(program.unitSystem).weight;
  const maxOf = (id: string) => program.oneRepMaxes.find((orm) => orm.exerciseId === id);
  if (!editing && exercises.length === 0 && !target) return null;

  return (
    <section
      role="region"
      aria-label="One rep maxes"
      data-slot="one-rep-max-panel"
      className="flex flex-col gap-3 rounded-lg border border-border-color bg-surface p-3 md:p-4"
    >
      <div className="flex items-center gap-2">
        <h2 className="shrink-0 text-h3 text-text">1RM</h2>
        <p className="min-w-0 flex-1 text-body-sm text-text-muted">Used to work out %1RM in every set</p>
        {editing && (
          <Button variant="ghost" onClick={() => setAdding(true)}>
            <Icon.Plus />
            Add lift
          </Button>
        )}
      </div>
      {exercises.length > 0 && (
        <ul className="grid grid-cols-1 items-start gap-2 md:grid-cols-4">
          {exercises.map((exercise) => {
            const max = maxOf(exercise.exerciseId);
            return (
              <li
                key={exercise.exerciseId}
                data-slot="one-rep-max-pill"
                className={cn(
                  "relative flex min-h-9 items-center gap-2 rounded-md bg-surface-sunken py-2 pr-3 pl-3",
                  editing &&
                    "group [@media(hover:hover)]:hover:border [@media(hover:hover)]:hover:border-border-color [@media(hover:hover)]:hover:bg-surface-raised [@media(hover:hover)]:hover:pr-2 [@media(hover:hover)]:focus-within:border [@media(hover:hover)]:focus-within:border-border-color [@media(hover:hover)]:focus-within:bg-surface-raised [@media(hover:hover)]:focus-within:pr-2",
                )}
              >
                <span className="min-w-0 flex-1 text-body-sm text-text">{exercise.exerciseName}</span>
                <span className={cn("shrink-0 text-code", max ? "text-primary" : "text-text-muted")}>
                  {max && max.value !== null ? `${formatWeight(max.value, unit, true)} ${unit}` : "not set"}
                </span>
                {editing && (
                  <>
                    {/* Covers the pill, so the whole pill sets the 1RM. */}
                    <button
                      type="button"
                      aria-label={`Set 1RM for ${exercise.exerciseName}`}
                      className="absolute inset-0 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-focus"
                      onClick={() => onTarget(exercise)}
                    />
                    {max && (
                      <IconButton
                        aria-label={`Remove 1RM for ${exercise.exerciseName}`}
                        className="relative hidden size-5 [@media(hover:hover)]:group-focus-within:inline-flex [@media(hover:hover)]:group-hover:inline-flex"
                        onClick={() => onRemove(exercise.exerciseId)}
                      >
                        <Icon.Trash />
                      </IconButton>
                    )}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {adding && (
        <ExercisePicker
          taken={new Set(exercises.map((e) => e.exerciseId))}
          takenNote="already listed"
          onClose={() => setAdding(false)}
          onPick={(exerciseId, exerciseName) => onTarget({ exerciseId, exerciseName })}
        />
      )}
      {target && (
        <OneRepMaxDialog
          target={target}
          unit={unit}
          current={maxOf(target.exerciseId)}
          onClose={() => onTarget(null)}
          onSet={onSet}
          onRemove={() => onRemove(target.exerciseId)}
        />
      )}
    </section>
  );
}

function OneRepMaxDialog({
  target,
  unit,
  current,
  onClose,
  onSet,
  onRemove,
}: {
  target: ExerciseRef;
  unit: WeightUnit;
  current?: OneRepMax;
  onClose: () => void;
  onSet: (oneRepMax: OneRepMax) => void;
  /** Removes the current 1RM; offered here too, as touch screens have no hover (research R6). */
  onRemove: () => void;
}) {
  // Stored in kg; typed and shown in the viewer's unit (004 FR-007, FR-009).
  const [value, setValue] = useState(current && current.value !== null ? formatWeight(current.value, unit, true) : "");
  const [weight, setWeight] = useState("");
  const [reps, setReps] = useState("");
  const [source, setSource] = useState<{ sourceWeight: number; sourceReps: number } | null>(null);
  const [error, setError] = useState<string>();
  const [estimateError, setEstimateError] = useState<string>();

  const estimate = async () => {
    const typed = parseWeight(weight, unit);
    if ("error" in typed) return setEstimateError(typed.error);
    const input = oneRepMaxInput.safeParse({ weight: typed.kg, reps: Number(reps) });
    if (!input.success) return setEstimateError(input.error.issues[0]?.message);
    try {
      const result = await api<OneRepMaxResponse>("POST", "/calc/one-rep-max", input.data);
      setValue(formatWeight(result.oneRepMax, unit, true));
      setSource({ sourceWeight: input.data.weight, sourceReps: input.data.reps });
      setEstimateError(undefined);
    } catch (failure) {
      setEstimateError(friendlyMessage(failure, "estimate the 1RM"));
    }
  };

  const save = () => {
    const typed = parseWeight(value, unit);
    if ("error" in typed) return setError(typed.error);
    const parsed = oneRepMaxSchema.safeParse({ ...target, ...source, value: typed.kg });
    if (!parsed.success) return setError(parsed.error.issues[0]?.message);
    onSet(parsed.data);
    onClose();
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={`1RM: ${target.exerciseName}`}
      footer={
        <>
          {current && (
            <Button
              variant="danger"
              className="mr-auto"
              onClick={() => {
                onRemove();
                onClose();
              }}
            >
              <Icon.Trash />
              Remove 1RM
            </Button>
          )}
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save}>Use this 1RM</Button>
        </>
      }
    >
      <div className="flex flex-col gap-5">
        <Field label={`One rep max (${unit})`} error={error}>
          {(props) => (
            <Input
              {...props}
              type="number"
              min={0}
              step="any"
              value={value}
              onChange={(e) => {
                setValue(e.target.value);
                setSource(null);
              }}
            />
          )}
        </Field>
        <fieldset className="flex flex-col gap-3">
          <legend className="mb-3 text-caption text-text-muted uppercase">Or estimate from a rep max</legend>
          <div className="flex items-end gap-3">
            <Field label={`Weight (${unit})`}>
              {(props) => (
                <Input {...props} type="number" value={weight} onChange={(e) => setWeight(e.target.value)} />
              )}
            </Field>
            <Field label="Reps (1–20)">
              {(props) => (
                <Input {...props} type="number" value={reps} onChange={(e) => setReps(e.target.value)} />
              )}
            </Field>
            <Button variant="secondary" className="mb-0.5" onClick={estimate}>
              Estimate
            </Button>
          </div>
          {estimateError && <p className="text-body-sm text-danger">{estimateError}</p>}
        </fieldset>
      </div>
    </Modal>
  );
}
