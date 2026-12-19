import type * as React from "react";
import type { LucideProps } from "lucide-react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ChevronDown,
  ChevronRight,
  Circle,
  CircleCheck,
  Columns2,
  Copy,
  GripVertical,
  Image,
  Info,
  Loader2,
  Minus,
  OctagonX,
  Pencil,
  MoreHorizontal,
  Plus,
  Search,
  StickyNote,
  Trash2,
  TriangleAlert,
  Upload,
  X,
} from "lucide-react";

// Shared icon set for programs screens (FR-006). Defaults: 16 px, 1.5 stroke, decorative.
function wrap(Base: React.ComponentType<LucideProps>) {
  return function WrappedIcon({ size = 16, strokeWidth = 1.5, ...rest }: LucideProps) {
    return <Base size={size} strokeWidth={strokeWidth} aria-hidden="true" {...rest} />;
  };
}

export const Icon = {
  ChevronDown: wrap(ChevronDown),
  ChevronRight: wrap(ChevronRight),
  ArrowLeft: wrap(ArrowLeft),
  ArrowRight: wrap(ArrowRight),
  Pencil: wrap(Pencil),
  Plus: wrap(Plus),
  X: wrap(X),
  Check: wrap(Check),
  Copy: wrap(Copy),
  Trash2: wrap(Trash2),
  GripVertical: wrap(GripVertical),
  MoreHorizontal: wrap(MoreHorizontal),
  Columns2: wrap(Columns2),
  StickyNote: wrap(StickyNote),
  Minus: wrap(Minus),
  Circle: wrap(Circle),
  Search: wrap(Search),
  Upload: wrap(Upload),
  Image: wrap(Image),
  CircleCheck: wrap(CircleCheck),
  Info: wrap(Info),
  Loader2: wrap(Loader2),
  OctagonX: wrap(OctagonX),
  TriangleAlert: wrap(TriangleAlert),
};
