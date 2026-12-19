import type { ExerciseSet, FeedbackChange } from "@pwr-bldr/shared";
import { useEffect, useState } from "react";
import { TableCell, TableRow } from "./ui/table";
import { Textarea } from "./ui/textarea";

const MAX_TEXT = 500;

interface Props {
  set: ExerciseSet;
  /** "<exercise>, set <n>", for labels. */
  of: string;
  /** The number of columns of the set table, so the box spans all of them. */
  columns: number;
  readOnly: boolean;
  onChange: (change: FeedbackChange) => void;
  /** Keeps the row with its set while the set is dragged. */
  style?: React.CSSProperties;
}

/** The warning-bordered "Failure reason" box in its own row under an Attempted set (FR-028). */
export function FailureReasonRow({ set, of, columns, readOnly, onChange, style }: Props) {
  const saved = set.failureReason ?? "";
  const [reason, setReason] = useState(saved);
  useEffect(() => setReason(saved), [saved]);
  const tooLong = reason.length > MAX_TEXT;

  if (readOnly && !saved) return null;

  return (
    <TableRow style={style} className="border-b border-border-color">
      <TableCell colSpan={columns} className="pt-0 pr-[72px] pb-3 pl-16 whitespace-normal">
        {readOnly ? (
          <p className="text-body-sm text-text-muted">Failure reason: {saved}</p>
        ) : (
          <div className="space-y-1">
            <div className="flex items-center justify-between">
              <label className="text-caption text-warning" htmlFor={`failure-${of}`}>
                Failure reason
              </label>
              <span className={`text-caption ${tooLong ? "text-danger" : "text-text-muted"}`}>
                {reason.length}/{MAX_TEXT}
              </span>
            </div>
            <Textarea
              id={`failure-${of}`}
              className="min-h-14 border-warning bg-surface-sunken px-2 py-2 text-body-sm"
              aria-label={`Failure reason, ${of}`}
              aria-invalid={tooLong}
              placeholder="Why wasn't the set completed?"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              onBlur={() => !tooLong && reason !== saved && onChange({ failureReason: reason })}
            />
            {tooLong && <p className="text-body-sm text-danger">Use at most 500 characters.</p>}
          </div>
        )}
      </TableCell>
    </TableRow>
  );
}
