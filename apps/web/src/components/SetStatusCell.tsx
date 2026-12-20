import { type ExerciseSet, type FeedbackChange, type SetStatus } from "@pwr-bldr/shared";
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

/** The menu lists the statuses in the drawn order. */
const MENU_ORDER: readonly SetStatus[] = ["COMPLETED", "ATTEMPTED", "PENDING"];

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

/**
 * The Status column (FR-027; design "Status picker — states"): the status pill. For users who may log
 * it the pill ends with a chevron and opens the "Set status" menu under it: Completed, Attempted and
 * Pending with their icons, the selected one checked.
 */
export function SetStatusCell({ set, setNumber, readOnly, onChange }: Props) {
  const status = set.status ?? "PENDING";

  if (readOnly) return <StatusBadge status={status} />;

  return (
    <div className="flex min-w-0">
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={`Status: ${STATUS_LABELS[status]}, set ${setNumber}`}
            className="relative inline-flex max-w-full items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-focus [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-y-3 [@media(pointer:coarse)]:after:inset-x-0 [@media(pointer:coarse)]:after:content-['']"
          >
            <StatusBadge status={status}>
              <Icon.ChevronDown />
            </StatusBadge>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start" sideOffset={2} data-slot="status-menu" className="w-[200px] min-w-0">
          <DropdownMenuLabel>Set status</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={status} onValueChange={(value) => onChange({ status: value as SetStatus })}>
            {MENU_ORDER.map((value) => (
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
