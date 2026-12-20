import { useId } from "react";
import { Icon } from "./Icon";
import { Textarea } from "./ui/textarea";

/** Coach notes limit shown in the counter (programs-ux FR-021). */
export const COACH_NOTES_MAX = 1000;

/**
 * A block's coach notes (FR-021), full width.
 *
 * Editing (design "Notes field"): label row with the Note icon, "Coach notes" and the count
 * (Caption muted, gap 6), then a 72 px textarea (surface-sunken, border, radius 4, padding 8/12,
 * Body small), gap 4.
 *
 * Reading (design "Coach notes (read only)"): surface-sunken panel, radius 8, 3 px secondary bar on
 * the left, padding 12/16/12/12, gap 12: the Note icon, then "Coach notes" and "Read only" over the
 * note in Body. Hidden when there is no note.
 */
export function CoachNotes({ notes, onChange }: { notes: string; onChange?: (notes: string) => void }) {
  const id = useId();
  if (onChange) {
    return (
      <div data-slot="coach-notes" className="flex flex-col gap-1">
        <div className="flex items-center gap-1.5 text-text-muted">
          <Icon.Note />
          <label htmlFor={id} className="min-w-0 flex-1 text-caption text-text-muted">
            Coach notes
          </label>
          <span className="text-caption text-text-muted">
            {notes.length}/{COACH_NOTES_MAX}
          </span>
        </div>
        <Textarea
          id={id}
          maxLength={COACH_NOTES_MAX}
          placeholder="Cues, intent or reminders for this block"
          className="h-[72px] min-h-[72px] rounded-sm text-body-sm [field-sizing:fixed]"
          value={notes}
          onChange={(e) => onChange(e.target.value)}
        />
      </div>
    );
  }
  if (!notes.trim()) return null;
  return (
    <div
      data-slot="coach-notes"
      className="flex gap-3 rounded-md border-l-[3px] border-secondary bg-surface-sunken py-3 pr-4 pl-3"
    >
      <Icon.Note className="shrink-0 text-secondary" />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <div className="flex items-center gap-2">
          <p className="min-w-0 flex-1 text-caption text-text-muted">Coach notes</p>
          <span className="text-caption text-text-muted">Read only</span>
        </div>
        <p className="text-body whitespace-pre-wrap text-text">{notes}</p>
      </div>
    </div>
  );
}
