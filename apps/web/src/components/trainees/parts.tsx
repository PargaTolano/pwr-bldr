import type { TraineeSummary } from "@pwr-bldr/shared";
import { initials } from "../../lib/handle";

export const formatDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { dateStyle: "medium" });
export const formatTime = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { timeStyle: "short" });

/** "{p}% done" or "Inactive" (FR-034). Both are drawn in the same colours; the word tells them apart. */
export function StatusPill({ trainee }: { trainee: TraineeSummary }) {
  const inactive = trainee.inactive || trainee.completionRate === null;
  return (
    <span
      data-slot="status-pill"
      className="inline-flex h-4 shrink-0 items-center rounded-sm bg-success-subtle px-2 text-caption whitespace-nowrap text-primary"
    >
      {inactive ? "Inactive" : `${trainee.completionRate}% done`}
    </span>
  );
}

const avatar = "flex size-6 shrink-0 items-center justify-center rounded-full text-caption";

export function Avatar({ handle }: { handle: string }) {
  return (
    <span aria-hidden="true" className={`${avatar} bg-border-color text-text`}>
      {initials(handle, 1)}
    </span>
  );
}

/** The "P" beside the program, drawn on the mobile cards only. */
export function ProgramAvatar() {
  return (
    <span aria-hidden="true" className={`${avatar} bg-success-subtle text-primary md:hidden`}>
      P
    </span>
  );
}

export const programNames = (trainee: TraineeSummary) => trainee.programs.map((p) => p.name).join(", ");
