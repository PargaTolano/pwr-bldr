import type { DraggableAttributes, DraggableSyntheticListeners } from "@dnd-kit/core";
import { Icon } from "./Icon";

interface Props {
  label: string;
  setRef: (element: HTMLElement | null) => void;
  attributes: DraggableAttributes;
  listeners: DraggableSyntheticListeners;
}

/** The only part of an item that starts a drag: a 16 px muted grip (design "Grip"). */
export function DragHandle({ label, setRef, attributes, listeners }: Props) {
  return (
    <button
      type="button"
      ref={setRef}
      {...attributes}
      {...listeners}
      aria-label={`Drag ${label}`}
      data-slot="drag-handle"
      className="relative flex size-4 shrink-0 cursor-grab touch-none items-center justify-center rounded-sm text-text-muted outline-none hover:text-text focus-visible:ring-2 focus-visible:ring-focus active:cursor-grabbing [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-3.5 [@media(pointer:coarse)]:after:content-['']"
    >
      <Icon.Grip />
    </button>
  );
}
