import type { ExerciseOption, Granularity } from "@pwr-bldr/shared";
import { formatDay } from "../../lib/progressFormat";
import { RANGES, type Range } from "../../lib/progressWindow";
import { DateField } from "../ui/date-field";
import { Label } from "../ui/label";
import { NativeSelect, NativeSelectOption } from "../ui/native-select";
import { Segmented } from "../ui/segmented";

const GRANULARITY: { value: Granularity; label: string }[] = [
  { value: "day", label: "Daily" },
  { value: "week", label: "Weekly" },
  { value: "month", label: "Monthly" },
];

/** A chosen value on this screen is drawn in the text colour, with the chevron 12 px from the edge. */
export const DASHBOARD_SELECT = "pr-3 [&_select]:text-text [&_[data-slot=native-select-icon]]:text-text";

const FIELD = "flex min-w-0 flex-col gap-2";
/** Below 768 px a segmented control fills the row in equal parts, as on the program list. */
const SEGMENTED = "h-9 max-md:flex max-md:w-full max-md:[&>button]:min-w-0 max-md:[&>button]:flex-1 max-md:[&>button]:px-0";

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
    <div data-slot="filters" className="flex flex-col gap-3 md:flex-row md:flex-wrap md:items-start md:justify-between md:gap-4">
      <div className={`${FIELD} md:w-65`}>
        <Label htmlFor="progress-exercise">Exercise</Label>
        <NativeSelect
          id="progress-exercise"
          className={`${DASHBOARD_SELECT} w-full`}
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
      <div className={FIELD}>
        <span className="text-label text-text">Aggregate</span>
        <Segmented
          label="Aggregate"
          className={SEGMENTED}
          value={props.granularity}
          onValueChange={(v) => props.onGranularity(v as Granularity)}
          items={GRANULARITY}
        />
      </div>
      <div className="flex min-w-0 flex-col gap-3 md:flex-row md:flex-wrap md:gap-2">
        <div className="flex gap-2">
          <div className={`${FIELD} flex-1 md:w-37.5 md:flex-none`}>
            <Label htmlFor="progress-from">From</Label>
            <DateField
              id="progress-from"
              value={all ? "" : props.from}
              text={all || !props.from ? "" : formatDay(props.from)}
              disabled={all}
              aria-invalid={props.fromError !== null}
              aria-describedby={props.fromError ? "progress-from-error" : undefined}
              onChange={(e) => props.onFrom(e.target.value)}
            />
            {props.fromError && (
              <p id="progress-from-error" role="alert" className="text-body-sm text-danger">
                {props.fromError}
              </p>
            )}
          </div>
          <div className={`${FIELD} flex-1 md:w-37.5 md:flex-none`}>
            <Label htmlFor="progress-to">To</Label>
            <DateField
              id="progress-to"
              value={props.to}
              text={props.to ? formatDay(props.to) : ""}
              onChange={(e) => props.onTo(e.target.value)}
            />
          </div>
        </div>
        <div className={FIELD}>
          <span className="text-label text-text">Range</span>
          <Segmented
            label="Range"
            className={SEGMENTED}
            value={props.range ?? ""}
            onValueChange={(v) => props.onRange(v as Range)}
            items={RANGES.map((r) => ({ value: r, label: r }))}
          />
        </div>
      </div>
    </div>
  );
}
