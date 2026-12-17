import { type ExerciseSet, type FeedbackChange, SET_STATUSES, type SetStatus } from "@pwr-bldr/shared";
import { useEffect, useState } from "react";
import { NativeSelect } from "./ui/native-select";
import { Textarea } from "./ui/textarea";

export const STATUS_LABELS: Record<SetStatus, string> = {
  PENDING: "Pending",
  COMPLETED: "Completed",
  ATTEMPTED: "Attempted",
};

const MAX_NOTES = 500;

interface Props {
  set: ExerciseSet;
  /** "<exercise>, set <n>", for labels. */
  of: string;
  readOnly: boolean;
  onChange: (change: FeedbackChange) => void;
}

/** The fixed Status column and, for attempted sets, their set notes (FR-024, FR-027). */
export function SetStatusCell({ set, of, readOnly, onChange }: Props) {
  const status = set.status ?? "PENDING";
  const saved = set.notes ?? "";
  const [notes, setNotes] = useState(saved);
  useEffect(() => setNotes(saved), [saved]);
  const tooLong = notes.length > MAX_NOTES;

  if (readOnly) {
    return (
      <div className="space-y-1">
        <span>{STATUS_LABELS[status]}</span>
        {status === "ATTEMPTED" && saved && <p className="text-xs text-muted-foreground">{saved}</p>}
      </div>
    );
  }

  return (
    <div className="min-w-32 space-y-1">
      <NativeSelect
        size="sm"
        aria-label={`Status, ${of}`}
        value={status}
        onChange={(e) => onChange({ status: e.target.value as SetStatus })}
      >
        {SET_STATUSES.map((value) => (
          <option key={value} value={value}>
            {STATUS_LABELS[value]}
          </option>
        ))}
      </NativeSelect>
      {status === "ATTEMPTED" && (
        <div>
          <Textarea
            className="min-h-14 text-xs"
            aria-label={`Set notes, ${of}`}
            aria-invalid={tooLong}
            placeholder="What happened?"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            onBlur={() => !tooLong && notes !== saved && onChange({ notes })}
          />
          <p className={`text-xs ${tooLong ? "text-destructive" : "text-muted-foreground"}`}>
            {tooLong ? "Use at most 500 characters." : `${notes.length}/${MAX_NOTES}`}
          </p>
        </div>
      )}
    </div>
  );
}
