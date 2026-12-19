import { type ExerciseSet, type FeedbackChange, SET_STATUSES, type SetStatus } from "@pwr-bldr/shared";
import type { ReactNode } from "react";
import { StatusBadge } from "./ui/badge";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { Icon } from "./Icon";

export const STATUS_LABELS: Record<SetStatus, string> = {
  PENDING: "Pending",
  COMPLETED: "Completed",
  ATTEMPTED: "Attempted",
};

/** Leading icon of each item in the "Set status" menu, as drawn. */
const MENU_ICON: Record<SetStatus, ReactNode> = {
  COMPLETED: <Icon.Check className="text-primary" />,
  ATTEMPTED: <Icon.Minus className="text-warning" />,
  PENDING: <Icon.Circle className="text-text-muted" />,
};

interface Props {
  set: ExerciseSet;
  /** The set's number in its exercise, for the trigger label. */
  setNumber: number;
  readOnly: boolean;
  onChange: (change: FeedbackChange) => void;
}

/** The Status column: a pill, plus a "Set status" menu for users who may log it (FR-027). */
export function SetStatusCell({ set, setNumber, readOnly, onChange }: Props) {
  const status = set.status ?? "PENDING";

  if (readOnly) return <StatusBadge status={status} />;

  return (
    <div className="w-32">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={`Status: ${STATUS_LABELS[status]}, set ${setNumber}`}
            className="inline-flex max-w-full items-center gap-1 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-focus [@media(pointer:coarse)]:min-h-11"
          >
            <StatusBadge status={status}>
              <Icon.ChevronDown />
            </StatusBadge>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" className="w-[200px]">
          <DropdownMenuLabel>Set status</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={status} onValueChange={(value) => onChange({ status: value as SetStatus })}>
            {SET_STATUSES.map((value) => (
              <DropdownMenuRadioItem key={value} value={value}>
                {MENU_ICON[value]}
                {STATUS_LABELS[value]}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
