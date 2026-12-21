import type { TraineeSummary } from "@pwr-bldr/shared";
import { cn } from "../../lib/cn";
import { initials } from "../../lib/handle";

export const formatDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { dateStyle: "medium" });
export const formatTime = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { timeStyle: "short" });

/** "{p}% done" or "Inactive" (FR-034). */
export function StatusPill({ trainee }: { trainee: TraineeSummary }) {
  const inactive = trainee.inactive || trainee.completionRate === null;
  return (
    <span
      data-slot="status-pill"
      className={cn(
        "inline-flex h-4 shrink-0 items-center rounded-sm px-2 text-caption whitespace-nowrap",
        inactive ? "bg-surface-raised text-text-muted" : "bg-success-subtle text-primary",
      )}
    >
      {inactive ? "Inactive" : `${trainee.completionRate}% done`}
    </span>
  );
}

export function Avatar({ handle }: { handle: string }) {
  return (
    <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full bg-border-color text-caption text-text">
      {initials(handle, 1)}
    </span>
  );
}

export const programNames = (trainee: TraineeSummary) => trainee.programs.map((p) => p.name).join(", ");
