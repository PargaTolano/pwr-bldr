import type * as React from "react";
import type { LucideProps } from "lucide-react";
import {
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CircleCheck,
  CircleSmall,
  Columns2,
  Copy,
  Dumbbell,
  Ellipsis,
  GripVertical,
  Image,
  Info,
  Loader2,
  LogOut,
  Menu,
  Minus,
  OctagonX,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash,
  TrendingUp,
  TriangleAlert,
  Upload,
  Users,
  X,
} from "lucide-react";

// The design's icon set (constitution, Design System): Lucide outline, 16 px, 1.5 px stroke,
// decorative. Names follow the design file ("Icon/<name>").
function wrap(Base: React.ComponentType<LucideProps>) {
  return function WrappedIcon({ size = 16, strokeWidth = 1.5, ...rest }: LucideProps) {
    return <Base size={size} strokeWidth={strokeWidth} aria-hidden="true" {...rest} />;
  };
}

export const Icon = {
  ChevronDown: wrap(ChevronDown),
  ChevronRight: wrap(ChevronRight),
  ChevronUp: wrap(ChevronUp),
  Plus: wrap(Plus),
  X: wrap(X),
  Check: wrap(Check),
  Copy: wrap(Copy),
  Trash: wrap(Trash),
  Grip: wrap(GripVertical),
  More: wrap(Ellipsis),
  Columns: wrap(Columns2),
  /** The pencil used by Coach notes and column renaming. */
  Note: wrap(Pencil),
  Minus: wrap(Minus),
  Circle: wrap(CircleSmall),
  Search: wrap(Search),
  Upload: wrap(Upload),
  Image: wrap(Image),
  // Not drawn: "Return to automatic" inside a set-table cell while it has focus (research R6).
  RotateCcw: wrap(RotateCcw),
  // Not drawn; used only by toasts.
  CircleCheck: wrap(CircleCheck),
  Info: wrap(Info),
  Loader2: wrap(Loader2),
  OctagonX: wrap(OctagonX),
  TriangleAlert: wrap(TriangleAlert),
  Dumbbell: wrap(Dumbbell),
  TrendingUp: wrap(TrendingUp),
  Users: wrap(Users),
  LogOut: wrap(LogOut),
  Menu: wrap(Menu),
};
