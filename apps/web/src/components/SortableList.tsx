import {
  type ClientRect,
  closestCenter,
  type CollisionDetection,
  DndContext,
  type DragEndEvent,
  KeyboardSensor,
  PointerSensor,
  TouchSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { type CSSProperties, Fragment, type ReactNode } from "react";
import { DragHandle } from "./DragHandle";

export interface Sort {
  /** Put these two on the element that moves. */
  ref: (element: HTMLElement | null) => void;
  style: CSSProperties;
  handle: ReactNode;
}

interface Props<T> {
  items: T[];
  /** Leave out to show the list without drag handles. */
  onMove?: (from: number, to: number) => void;
  /** Names the item on its handle. */
  label: (item: T, index: number) => string;
  children: (item: T, index: number, sort?: Sort) => ReactNode;
}

/** How far outside its list, in pixels, an item may be dropped and still be moved. */
const MARGIN = 16;

export function withinList(point: { x: number; y: number }, rects: ClientRect[]): boolean {
  return (
    point.x >= Math.min(...rects.map((r) => r.left)) - MARGIN &&
    point.x <= Math.max(...rects.map((r) => r.right)) + MARGIN &&
    point.y >= Math.min(...rects.map((r) => r.top)) - MARGIN &&
    point.y <= Math.max(...rects.map((r) => r.bottom)) + MARGIN
  );
}

/** The closest sibling, or none when the pointer has left the list. A keyboard has no pointer. */
const closestInList: CollisionDetection = (args) =>
  args.pointerCoordinates && !withinList(args.pointerCoordinates, [...args.droppableRects.values()])
    ? []
    : closestCenter(args);

/** One list of siblings. Each list has its own context, so items cannot leave their parent. */
export function SortableList<T extends { id?: string }>({ items, onMove, label, children }: Props<T>) {
  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 4 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 150, tolerance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );
  const ids = items.map((item, i) => item.id ?? String(i));

  if (!onMove) {
    return items.map((item, i) => <Fragment key={ids[i]}>{children(item, i)}</Fragment>);
  }

  const drop = ({ active, over }: DragEndEvent) => {
    if (over && over.id !== active.id) {
      onMove(ids.indexOf(String(active.id)), ids.indexOf(String(over.id)));
    }
  };

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestInList}
      onDragEnd={drop}
      // Screen-reader nodes go to the body: a list may sit inside a <tbody>.
      accessibility={{ container: document.body }}
    >
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        {items.map((item, i) => (
          <SortableItem key={ids[i]} id={ids[i]!} label={label(item, i)}>
            {(sort) => children(item, i, sort)}
          </SortableItem>
        ))}
      </SortableContext>
    </DndContext>
  );
}

function SortableItem({ id, label, children }: { id: string; label: string; children: (sort: Sort) => ReactNode }) {
  const sortable = useSortable({ id });
  return children({
    ref: sortable.setNodeRef,
    style: {
      transform: CSS.Translate.toString(sortable.transform),
      transition: sortable.transition,
      ...(sortable.isDragging ? { position: "relative", zIndex: 10, opacity: 0.8 } : {}),
    },
    handle: (
      <DragHandle
        label={label}
        setRef={sortable.setActivatorNodeRef}
        attributes={sortable.attributes}
        listeners={sortable.listeners}
      />
    ),
  });
}
