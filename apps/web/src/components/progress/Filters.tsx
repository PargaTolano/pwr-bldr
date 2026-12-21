import type { ExerciseOption, Granularity } from "@pwr-bldr/shared";
import { RANGES, type Range } from "../../lib/progressWindow";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import { NativeSelect, NativeSelectOption } from "../ui/native-select";
import { Segmented } from "../ui/segmented";

const GRANULARITY: { value: Granularity; label: string }[] = [
  { value: "day", label: "Daily" },
  { value: "week", label: "Weekly" },
  { value: "month", label: "Monthly" },
];

/**
 * The dashboard filters (FR-010..FR-013): Exercise, Aggregate, From, To and Range. The From error
 * comes from the shared schema through `fromError`; nothing is checked by hand here.
 */
export function Filters(props: {
  exercises: ExerciseOption[];
  exercise: string | null;
  granularity: Granularity;
  from: string;
  to: string;
  range: Range | null;
  fromError: string | null;
  onExercise: (id: string) => void;
  onGranularity: (g: Granularity) => void;
  onFrom: (value: string) => void;
  onTo: (value: string) => void;
  onRange: (r: Range) => void;
}) {
  const all = props.range === "All";
  const selected = props.exercises.find((e) => e.exerciseId === props.exercise);
  return (
    <div data-slot="filters" className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-end md:gap-4">
      <div className="flex min-w-0 flex-col gap-1.5">
        <Label htmlFor="progress-exercise">Exercise</Label>
        <NativeSelect
          id="progress-exercise"
          className="w-full md:w-64 [&_[data-slot=native-select-icon]]:text-text"
          disabled={props.exercises.length === 0}
          value={props.exercise ?? ""}
          title={selected?.name}
          onChange={(e) => props.onExercise(e.target.value)}
        >
          {props.exercises.map((e) => (
            <NativeSelectOption key={e.exerciseId} value={e.exerciseId} title={e.name}>
              {e.name}
            </NativeSelectOption>
          ))}
        </NativeSelect>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-body-sm text-text-muted">Aggregate</span>
        <Segmented
          label="Aggregate"
          value={props.granularity}
          onValueChange={(v) => props.onGranularity(v as Granularity)}
          items={GRANULARITY.map((g) => (g))}
        />
      </div>
      <div className="flex gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <Label htmlFor="progress-from">From</Label>
          <Input
            id="progress-from"
            type="date"
            value={all ? "" : props.from}
            disabled={all}
            aria-invalid={props.fromError !== null}
            aria-describedby={props.fromError ? "progress-from-error" : undefined}
            onChange={(e) => props.onFrom(e.target.value)}
          />
        </div>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <Label htmlFor="progress-to">To</Label>
          <Input id="progress-to" type="date" value={props.to} onChange={(e) => props.onTo(e.target.value)} />
        </div>
      </div>
      <div className="flex flex-col gap-1.5">
        <span className="text-body-sm text-text-muted">Range</span>
        <Segmented
          label="Range"
          value={props.range ?? ""}
          onValueChange={(v) => props.onRange(v as Range)}
          items={RANGES.map((r) => ({ value: r, label: r }))}
        />
      </div>
      {props.fromError && (
        <p id="progress-from-error" role="alert" className="w-full text-body text-danger">
          {props.fromError}
        </p>
      )}
    </div>
  );
}
