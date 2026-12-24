import type * as React from "react";
import type { LucideProps } from "lucide-react";
import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  CircleCheck,
  CircleSmall,
  Columns2,
  Copy,
  Ellipsis,
  GitFork,
  Globe,
  GripVertical,
  Image,
  Info,
  KeyRound,
  Loader2,
  Lock,
  LogOut,
  Mail,
  Menu,
  Minus,
  OctagonX,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  ShieldCheck,
  Smartphone,
  Star,
  Tag,
  Trash,
  TriangleAlert,
  Upload,
  User,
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

/** An icon the design draws itself, with no Lucide match: one path on the 16 px grid. */
function drawn(path: string) {
  return function DrawnIcon({ size = 16, strokeWidth = 1.5, ...rest }: LucideProps) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 16 16"
        fill="none"
        stroke="currentColor"
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
        {...rest}
      >
        <path d={path} />
      </svg>
    );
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
  Programs: drawn("M3 2.5h10v11.5H3zM5.5 6h5M5.5 8.5h5M5.5 11h3"),
  Progress: drawn("M2 2v12h12M5 10.5l3-3 2 2 3.5-4.5"),
  Users: wrap(Users),
  User: wrap(User),
  Globe: wrap(Globe),
  Star: wrap(Star),
  Fork: wrap(GitFork),
  Tag: wrap(Tag),
  LogOut: wrap(LogOut),
  Menu: wrap(Menu),
  ArrowLeft: wrap(ArrowLeft),
  Mail: wrap(Mail),
  Phone: wrap(Smartphone),
  Shield: wrap(ShieldCheck),
  Key: wrap(KeyRound),
  Lock: wrap(Lock),
  Google: drawn("M12.2 4.2A5.5 5.5 0 1 0 13.5 8H8.5"),
};
