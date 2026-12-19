import type { ExerciseSet, FeedbackChange } from "@pwr-bldr/shared";
import { useEffect, useId, useState } from "react";
import { cn } from "@/lib/cn";
import { Textarea } from "./ui/textarea";

const MAX_TEXT = 500;

interface Props {
  set: ExerciseSet;
  /** "<exercise>, set <n>", for labels. */
  of: string;
  readOnly: boolean;
  onChange: (change: FeedbackChange) => void;
}

/**
 * The "Failure reason" under an Attempted set, inside its set row (FR-028; design "Failure reason"):
 * padding 0/72/12/64, gap 4. A label row ("Failure reason" Caption warning, count Caption muted),
 * then a 56 px textarea (surface-sunken, 1 px warning border, radius 4, padding 8/12, Body small).
 * Read only: the label and the text, or nothing when there is none.
 */
export function FailureReasonRow({ set, of, readOnly, onChange }: Props) {
  const saved = set.failureReason ?? "";
  const [reason, setReason] = useState(saved);
  useEffect(() => setReason(saved), [saved]);
  const tooLong = reason.length > MAX_TEXT;
  const id = useId();

  if (readOnly && !saved) return null;

  return (
    <div role="row" data-slot="failure-reason" className="flex flex-col gap-1 pr-[72px] pb-3 pl-16">
      <div role="cell" className="contents">
        <div className="flex items-center justify-between">
          {readOnly ? (
            <span className="text-caption text-warning">Failure reason</span>
          ) : (
            <label className="text-caption text-warning" htmlFor={id}>
              Failure reason
            </label>
          )}
          {!readOnly && (
            <span className={cn("text-caption", tooLong ? "text-danger" : "text-text-muted")}>
              {reason.length}/{MAX_TEXT}
            </span>
          )}
        </div>
        {readOnly ? (
          <p className="text-body-sm text-text" aria-label={`Failure reason, ${of}: ${saved}`}>
            {saved}
          </p>
        ) : (
          <>
            <Textarea
              id={id}
              className="h-14 min-h-14 rounded-sm border-warning px-3 py-2 text-body-sm [field-sizing:fixed] focus:border-warning"
              aria-label={`Failure reason, ${of}`}
              aria-invalid={tooLong}
              placeholder="Why wasn't the set completed?"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              onBlur={() => !tooLong && reason !== saved && onChange({ failureReason: reason })}
            />
            {tooLong && <p className="text-body-sm text-danger">Use at most 500 characters.</p>}
          </>
        )}
      </div>
    </div>
  );
}
