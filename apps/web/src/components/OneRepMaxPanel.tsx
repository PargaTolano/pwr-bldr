import {
  type OneRepMax,
  oneRepMaxInput,
  type OneRepMaxResponse,
  oneRepMaxSchema,
  type ProgramContent,
  type WeightUnit,
} from "@pwr-bldr/shared";
import { useState } from "react";
import { api } from "../api/client";
import { friendlyMessage } from "../lib/errorMessages";
import { useUnits } from "../lib/displayPreferences";
import { formatWeight, parseWeight } from "../lib/weightDisplay";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Modal } from "./Modal";
import { Field } from "./Field";
import { Input } from "./ui/input";

export interface ExerciseRef {
  exerciseId: string;
  exerciseName: string;
}

/** Every exercise the program uses or has a 1RM for. */
function programExercises(program: ProgramContent): ExerciseRef[] {
  const names = new Map<string, string>();
  const used = program.weeks.flatMap((w) => w.days).flatMap((d) => d.blocks).flatMap((b) => b.exercises);
  for (const item of [...used, ...program.oneRepMaxes]) {
    if (item.exerciseId) names.set(item.exerciseId, item.exerciseName ?? item.exerciseId);
  }
  return [...names]
    .map(([exerciseId, exerciseName]) => ({ exerciseId, exerciseName }))
    .sort((a, b) => a.exerciseName.localeCompare(b.exerciseName));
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

export function OneRepMaxPanel({ program, editing, target, onTarget, onSet, onRemove }: Props) {
  const exercises = programExercises(program);
  const unit = useUnits(program.unitSystem).weight;
  const maxOf = (id: string) => program.oneRepMaxes.find((orm) => orm.exerciseId === id);
  const shown = editing ? exercises : exercises.filter((e) => maxOf(e.exerciseId));
  if (shown.length === 0 && !target) return null;

  return (
    <Card role="region" aria-label="One rep maxes" className="gap-2 p-4">
      <h2 className="font-semibold">1RM</h2>
      <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((exercise) => {
          const max = maxOf(exercise.exerciseId);
          return (
            <li key={exercise.exerciseId} className="flex items-center justify-between gap-2 text-sm">
              <span>
                {exercise.exerciseName}: {max ? `${formatWeight(max.value, unit, true)} ${unit}` : "not set"}
              </span>
              {editing && (
                <span className="flex gap-1">
                  <Button
                    size="sm"
                    variant="outline"
                    aria-label={`Set 1RM for ${exercise.exerciseName}`}
                    onClick={() => onTarget(exercise)}
                  >
                    Set
                  </Button>
                  {max && (
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Remove 1RM for ${exercise.exerciseName}`}
                      onClick={() => onRemove(exercise.exerciseId)}
                    >
                      ✕
                    </Button>
                  )}
                </span>
              )}
            </li>
          );
        })}
      </ul>
      {target && (
        <OneRepMaxDialog
          target={target}
          unit={unit}
          current={maxOf(target.exerciseId)}
          onClose={() => onTarget(null)}
          onSet={onSet}
        />
      )}
    </Card>
  );
}

function OneRepMaxDialog({
  target,
  unit,
  current,
  onClose,
  onSet,
}: {
  target: ExerciseRef;
  unit: WeightUnit;
  current?: OneRepMax;
  onClose: () => void;
  onSet: (oneRepMax: OneRepMax) => void;
}) {
  // Stored in kg; typed and shown in the viewer's unit (004 FR-007, FR-009).
  const [value, setValue] = useState(current ? formatWeight(current.value, unit, true) : "");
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
    <Modal open onClose={onClose} title={`1RM: ${target.exerciseName}`}>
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
      <fieldset className="space-y-2 rounded-md border border-border p-3">
        <legend className="px-1 text-sm">Or estimate from a rep max</legend>
        <div className="flex items-end gap-2">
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
          <Button variant="outline" onClick={estimate}>
            Estimate
          </Button>
        </div>
        {estimateError && <p className="text-sm text-destructive">{estimateError}</p>}
      </fieldset>
      <Button onClick={save}>Use this 1RM</Button>
    </Modal>
  );
}
