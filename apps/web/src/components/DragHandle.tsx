import type { DraggableAttributes, DraggableSyntheticListeners } from "@dnd-kit/core";
import { GripVerticalIcon } from "lucide-react";

interface Props {
  label: string;
  setRef: (element: HTMLElement | null) => void;
  attributes: DraggableAttributes;
  listeners: DraggableSyntheticListeners;
}

/** The only part of an item that starts a drag. */
export function DragHandle({ label, setRef, attributes, listeners }: Props) {
  return (
    <button
      type="button"
      ref={setRef}
      {...attributes}
      {...listeners}
      aria-label={`Drag ${label}`}
      className="shrink-0 cursor-grab touch-none rounded p-1 text-text-muted hover:bg-surface-sunken focus-visible:ring-2 focus-visible:ring-ring active:cursor-grabbing"
    >
      <GripVerticalIcon className="size-4" aria-hidden />
    </button>
  );
}
