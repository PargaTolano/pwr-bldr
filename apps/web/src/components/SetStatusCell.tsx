import { type ExerciseSet, type FeedbackChange, SET_STATUSES, type SetStatus } from "@pwr-bldr/shared";
import { type ReactNode, useEffect, useState } from "react";
import { Badge } from "./ui/badge";
import { Textarea } from "./ui/textarea";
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

const MAX_TEXT = 500;

interface Props {
  set: ExerciseSet;
  /** "<exercise>, set <n>", for labels. */
  of: string;
  /** The set's number in its exercise, for the trigger label. */
  setNumber: number;
  readOnly: boolean;
  onChange: (change: FeedbackChange) => void;
}

/** The Status column: a pill, plus a "Set status" menu for users who may log it, and the failure reason (FR-027, FR-028). */
export function SetStatusCell({ set, of, setNumber, readOnly, onChange }: Props) {
  const status = set.status ?? "PENDING";
  const saved = set.failureReason ?? "";
  const [reason, setReason] = useState(saved);
  useEffect(() => setReason(saved), [saved]);
  const tooLong = reason.length > MAX_TEXT;
  const pill = STATUS_PILL[status];

  if (readOnly) {
    return (
      <div className="space-y-1">
        <Badge tone={pill.tone}>
          {pill.icon}
          {STATUS_LABELS[status]}
        </Badge>
        {status === "ATTEMPTED" && saved && (
          <p className="text-body-sm text-text-muted">Failure reason: {saved}</p>
        )}
      </div>
    );
  }

  return (
    <div className="w-32 space-y-1">
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <button
            type="button"
            aria-label={`Status: ${STATUS_LABELS[status]}, set ${setNumber}`}
            className="inline-flex max-w-full items-center gap-1 rounded-full outline-none focus-visible:ring-1 focus-visible:ring-focus [@media(pointer:coarse)]:min-h-11"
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
      {status === "ATTEMPTED" && (
        <FailureReasonBox
          of={of}
          reason={reason}
          tooLong={tooLong}
          onChangeText={setReason}
          onCommit={() => !tooLong && reason !== saved && onChange({ failureReason: reason })}
        />
      )}
    </div>
  );
}

/** The warning-bordered Failure reason box under an Attempted set (FR-028). */
function FailureReasonBox({
  of,
  reason,
  tooLong,
  onChangeText,
  onCommit,
}: {
  of: string;
  reason: string;
  tooLong: boolean;
  onChangeText: (text: string) => void;
  onCommit: () => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <label className="text-caption text-warning" htmlFor={`failure-${of}`}>
          Failure reason
        </label>
        <span className={`text-caption ${tooLong ? "text-danger" : "text-text-muted"}`}>
          {reason.length}/{MAX_TEXT}
        </span>
      </div>
      <Textarea
        id={`failure-${of}`}
        className="min-h-14 border-warning bg-surface-sunken px-2 py-2 text-body-sm"
        aria-label={`Failure reason, ${of}`}
        aria-invalid={tooLong}
        placeholder="Why wasn't the set completed?"
        value={reason}
        onChange={(e) => onChangeText(e.target.value)}
        onBlur={onCommit}
      />
      {tooLong && <p className="text-body-sm text-danger">Use at most 500 characters.</p>}
    </div>
  );
}
