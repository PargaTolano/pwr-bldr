import { type ExerciseSet, type FeedbackChange, SET_STATUSES, type SetStatus } from "@pwr-bldr/shared";
import type { ReactNode } from "react";
import { Badge } from "./ui/badge";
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

/** Pill tone and icon per status (FR-029). Set rows are never tinted by status. */
const STATUS_PILL: Record<SetStatus, { tone: "success" | "warning" | "neutral"; icon: ReactNode }> = {
  PENDING: { tone: "neutral", icon: <Icon.Circle size={6} strokeWidth={1.5} fill="none" /> },
  COMPLETED: { tone: "success", icon: <Icon.Check size={12} /> },
  ATTEMPTED: { tone: "warning", icon: <Icon.Minus size={12} /> },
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
  const pill = STATUS_PILL[status];

  if (readOnly) {
    return (
      <Badge tone={pill.tone}>
        {pill.icon}
        {STATUS_LABELS[status]}
      </Badge>
    );
  }

  return (
    <div className="w-32">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={`Status: ${STATUS_LABELS[status]}, set ${setNumber}`}
            className="inline-flex max-w-full items-center gap-1 rounded-full outline-none focus-visible:ring-2 focus-visible:ring-focus [@media(pointer:coarse)]:min-h-11"
          >
            <Badge tone={pill.tone}>
              {pill.icon}
              {STATUS_LABELS[status]}
              <Icon.ChevronDown size={12} />
            </Badge>
          </button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          <DropdownMenuLabel>Set status</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={status} onValueChange={(value) => onChange({ status: value as SetStatus })}>
            {SET_STATUSES.map((value) => (
              <DropdownMenuRadioItem key={value} value={value}>
                {STATUS_LABELS[value]}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
