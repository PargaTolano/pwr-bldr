import type { ExerciseSet, FeedbackChange } from "@pwr-bldr/shared";
import { useEffect, useState } from "react";
import { Textarea } from "./ui/textarea";

const MAX_NOTES = 500;

interface Props {
  set: ExerciseSet;
  /** "<exercise>, set <n>", for labels. */
  of: string;
  /** View-and-copy users read notes; everyone else with feedback access writes them. */
  readOnly: boolean;
  onChange: (change: FeedbackChange) => void;
}

/** Trainee notes on any set (004 FR-020 to FR-022, FR-025). Saved on blur when they change. */
export function SetNotesCell({ set, of, readOnly, onChange }: Props) {
  const saved = set.notes ?? "";
  const [text, setText] = useState(saved);
  useEffect(() => setText(saved), [saved]);
  const tooLong = text.length > MAX_NOTES;

  if (readOnly) return <p className="text-body">{saved || "—"}</p>;

  return (
    <div className="min-w-40 space-y-1">
      <Textarea
        className="min-h-8 px-2 py-1 text-body-sm [@media(pointer:coarse)]:min-h-11"
        aria-label={`Notes, ${of}`}
        aria-invalid={tooLong}
        placeholder="Add a note"
        value={text}
        onChange={(e) => setText(e.target.value)}
        onBlur={() => !tooLong && text !== saved && onChange({ notes: text })}
      />
      <p className={`text-body-sm ${tooLong ? "text-danger" : "text-text-muted"}`}>
        {tooLong ? "Use at most 500 characters." : `${text.length}/${MAX_NOTES}`}
      </p>
    </div>
  );
}
