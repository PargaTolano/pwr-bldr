import { useId } from "react";
import { Textarea } from "../ui/textarea";

const LIMIT = 160;

/** The program's optional description while editing (FR-023). Not drawn in the design file. */
export function DescriptionField({ value, onChange }: { value: string; onChange: (description: string) => void }) {
  const id = useId();
  return (
    <div data-slot="description-field" className="flex w-full flex-col gap-1 md:w-120">
      <div className="flex items-center justify-between gap-2 text-caption text-text-muted">
        <label htmlFor={id}>Description</label>
        <span aria-hidden="true">
          {value.length}/{LIMIT}
        </span>
      </div>
      <Textarea
        id={id}
        rows={2}
        maxLength={LIMIT}
        placeholder="What this program is for"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </div>
  );
}
