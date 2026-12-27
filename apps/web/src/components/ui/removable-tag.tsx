import type { ReactNode } from "react";
import { Icon } from "../Icon";

/** A pill with a small remove button (design "Tag input", node 17126). */
export function RemovableTag({ children, removeLabel, onRemove }: { children: ReactNode; removeLabel: string; onRemove: () => void }) {
  return (
    <span className="flex h-6 min-w-0 items-center gap-1 rounded-full bg-surface-raised px-2 text-caption text-text">
      <span className="truncate">{children}</span>
      <button
        type="button"
        aria-label={removeLabel}
        className="relative flex size-4 shrink-0 cursor-pointer items-center justify-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-focus [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-3.5"
        onClick={onRemove}
      >
        <Icon.X />
      </button>
    </span>
  );
}
