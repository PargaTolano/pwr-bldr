import { type ExerciseSet, type FeedbackChange, SET_STATUSES, type SetStatus } from "@pwr-bldr/shared";
import { useEffect, useState } from "react";
import { NativeSelect } from "./ui/native-select";
import { Textarea } from "./ui/textarea";

export const STATUS_LABELS: Record<SetStatus, string> = {
  PENDING: "Pending",
  COMPLETED: "Completed",
  ATTEMPTED: "Attempted",
};

/** Row tint at 8% of the status color (004 FR-014 to FR-016). Pending keeps the row unchanged. */
export const STATUS_ROW_CLASS: Record<SetStatus, string> = {
  PENDING: "",
  COMPLETED: "bg-success/[0.08]",
  ATTEMPTED: "bg-info/[0.08]",
};

/** Readable status text in each theme (004 research R10). Pending keeps the default color. */
export const STATUS_TEXT_CLASS: Record<SetStatus, string> = {
  PENDING: "",
  COMPLETED: "text-success-text",
  ATTEMPTED: "text-info-text",
};

const MAX_TEXT = 500;

interface Props {
  set: ExerciseSet;
  /** "<exercise>, set <n>", for labels. */
  of: string;
  readOnly: boolean;
  onChange: (change: FeedbackChange) => void;
}

/** The fixed Status column and, for attempted sets, the optional failure reason (004 FR-023). */
export function SetStatusCell({ set, of, readOnly, onChange }: Props) {
  const status = set.status ?? "PENDING";
  const saved = set.failureReason ?? "";
  const [reason, setReason] = useState(saved);
  useEffect(() => setReason(saved), [saved]);
  const tooLong = reason.length > MAX_TEXT;

  if (readOnly) {
    return (
      <div className="space-y-1">
        <span className={STATUS_TEXT_CLASS[status]}>{STATUS_LABELS[status]}</span>
        {status === "ATTEMPTED" && saved && (
          <p className="text-xs text-muted-foreground">Failure reason: {saved}</p>
        )}
      </div>
    );
  }

  return (
    <div className="min-w-32 space-y-1">
      <NativeSelect
        size="sm"
        aria-label={`Status, ${of}`}
        className={STATUS_TEXT_CLASS[status]}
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
          <label className="text-xs text-muted-foreground" htmlFor={`failure-${of}`}>
            Failure reason
          </label>
          <Textarea
            id={`failure-${of}`}
            className="min-h-14 text-xs"
            aria-label={`Failure reason, ${of}`}
            aria-invalid={tooLong}
            placeholder="Why wasn't the set completed?"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            onBlur={() => !tooLong && reason !== saved && onChange({ failureReason: reason })}
          />
          <p className={`text-xs ${tooLong ? "text-destructive" : "text-muted-foreground"}`}>
            {tooLong ? "Use at most 500 characters." : `${reason.length}/${MAX_TEXT}`}
          </p>
        </div>
      )}
    </div>
  );
}
