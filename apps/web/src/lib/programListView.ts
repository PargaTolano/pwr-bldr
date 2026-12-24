import type { ProgramListItem, ProgramRelation } from "@pwr-bldr/shared";

export type ListFilter = "all" | "owned" | "shared" | "coached";

/** The relation each filter shows; "all" shows every program. */
export const FILTER_RELATION: Record<ListFilter, ProgramRelation | undefined> = {
  all: undefined,
  owned: "OWNED",
  shared: "SHARED",
  coached: "COACHED",
};

/** Counts per filter over the full list, so each tab shows its total (FR-012). */
export function filterCounts(items: ProgramListItem[]): Record<ListFilter, number> {
  return {
    all: items.length,
    owned: items.filter((p) => p.relation === "OWNED").length,
    shared: items.filter((p) => p.relation === "SHARED").length,
    coached: items.filter((p) => p.relation === "COACHED").length,
  };
}

/** "{all} program(s) · {coached} you coach"; the second part is omitted when none are coached. */
export function listSummary(items: ProgramListItem[]): string {
  const all = items.length;
  const coached = items.filter((p) => p.relation === "COACHED").length;
  const programs = `${all} ${all === 1 ? "program" : "programs"}`;
  return coached > 0 ? `${programs} · ${coached} you coach` : programs;
}

/** Narrows a list to the programs whose names contain the search text, ignoring case. */
export function searchPrograms(items: ProgramListItem[], term: string): ProgramListItem[] {
  const needle = term.trim().toLowerCase();
  if (!needle) return items;
  return items.filter((p) => p.name.toLowerCase().includes(needle));
}

/** Duplicate is offered on every row the user may copy (data-model §5, R-07 CAN_COPY). */
export function canDuplicate(item: ProgramListItem): boolean {
  if (item.readOnly) return false;
  return item.relation === "OWNED" || item.relation === "COACHED" || (item.relation === "SHARED" && item.level !== "TRAINEE");
}

/** The role pill text on a row: owner, coaching, or the share level. */
export function rolePill(item: ProgramListItem): string {
  if (item.relation === "OWNED") return "Owner";
  if (item.relation === "COACHED") return "Coaching";
  return item.level === "FULL" ? "Full" : item.level === "VIEW_COPY" ? "View and copy" : "Trainee";
}
