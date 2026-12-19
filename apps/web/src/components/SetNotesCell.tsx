import type { ExerciseSet, FeedbackChange } from "@pwr-bldr/shared";
import { useEffect, useId, useState } from "react";
import { cn } from "@/lib/cn";

const MAX_NOTES = 500;

interface Props {
  set: ExerciseSet;
  /** "<exercise>, set <n>", for labels. */
  of: string;
  /** View-and-copy users read notes; everyone else with feedback access writes them. */
  readOnly: boolean;
  onChange: (change: FeedbackChange) => void;
}

/**
 * Trainee notes on any set (004 FR-020 to FR-022, FR-025), in the Notes cell (design "Notes"): the
 * note, or a muted "Add a note", in Body small. While focused the field is drawn as the focused note
 * input (2 px primary border, radius 4, full cell width) and shows its count. Saved on blur when it
 * changes. Read only: the note or "—".
 */
export function SetNotesCell({ set, of, readOnly, onChange }: Props) {
  const saved = set.notes ?? "";
  const [text, setText] = useState(saved);
  useEffect(() => setText(saved), [saved]);
  const tooLong = text.length > MAX_NOTES;
  const countId = useId();

  if (readOnly) return <p className="min-w-0 truncate text-body-sm text-text" title={saved || undefined}>{saved || "—"}</p>;

  return (
    <div className="group/note relative w-full min-w-0">
      <input
        type="text"
        data-slot="note-input"
        className={cn(
          "h-7 w-full min-w-0 truncate rounded-sm border-0 bg-transparent p-0 text-body-sm text-text outline-none placeholder:text-text-muted focus:border-2 focus:border-primary focus:bg-surface-sunken focus:px-2.5 focus:pr-16 [@media(pointer:coarse)]:h-11",
          tooLong && "border-2 border-danger px-2.5",
        )}
        aria-label={`Notes, ${of}`}
        aria-invalid={tooLong}
        aria-describedby={countId}
        placeholder="Add a note"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => !tooLong && text !== saved && onChange({ notes: text })}
      />
      <span
        id={countId}
        className={cn(
          "pointer-events-none absolute top-1/2 right-2.5 hidden -translate-y-1/2 bg-surface-sunken text-caption group-focus-within/note:block",
          tooLong ? "block text-danger" : "text-text-muted",
        )}
      >
        {tooLong ? "Use at most 500 characters." : `${text.length}/${MAX_NOTES}`}
      </span>
    </div>
  );
}
