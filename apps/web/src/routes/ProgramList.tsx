import type { ProgramListItem } from "@pwr-bldr/shared";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { useMe } from "../api/auth";
import { useDeleteProgram, usePrograms } from "../api/programs";
import { useCopyProgram } from "../api/shares";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { CreateProgramDialog } from "../components/CreateProgramDialog";
import { Icon } from "../components/Icon";
import { Button } from "../components/ui/button";
import { IconButton } from "../components/ui/icon-button";
import { SearchField } from "../components/ui/search-field";
import { Segmented } from "../components/ui/segmented";
import { Skeleton, SkeletonRegion } from "../components/ui/skeleton";
import {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableHead,
  DataTableHeader,
  DataTableHeaderRow,
  DataTableRow,
} from "../components/ui/table";
import { cn } from "../lib/cn";
import { friendlyMessage } from "../lib/errorMessages";
import {
  canDuplicate,
  FILTER_RELATION,
  type ListFilter,
  filterCounts,
  listSummary,
  rolePill,
  searchPrograms,
} from "../lib/programListView";

/** Empty-state copy per filter (kept from 003). */
const EMPTY: Record<ListFilter, string> = {
  all: "No programs yet. Create your first one.",
  owned: "You have no programs of your own yet.",
  shared: "Nobody has shared a program with you yet.",
  coached: "You are not coaching anyone yet.",
};

const formatDate = (iso: string) => new Date(iso).toLocaleDateString(undefined, { dateStyle: "medium" });
const formatTime = (iso: string) => new Date(iso).toLocaleTimeString(undefined, { timeStyle: "short" });

// Column widths of the design's "Program list" table. Name takes the rest; below 1440 px the
// person and date columns give up width. Below 768 px a row is a stacked card instead.
const COLUMN = {
  name: "md:min-w-36 md:flex-1",
  person: "md:shrink md:basis-70",
  updated: "md:min-w-30 md:shrink md:basis-50",
  actions: "shrink-0 md:w-24 md:pr-2 md:pl-0",
};

/** Desktop cells pad 0/16; in the mobile card the row pads instead. */
const CELL = "max-md:px-0";

/**
 * A person as an initial mark and their email, or "You" with the viewer's own initial, or a dash
 * when there is none. `role` names the person in the mobile card, which has no column headers.
 */
function Person({ role, email, you, viewer }: { role: string; email: string | null; you: boolean; viewer: string }) {
  const name = you ? "You" : email;
  if (!name) return <span className="text-text-muted">—</span>;
  return (
    <span className="flex min-w-0 items-center gap-2">
      <span className="sr-only md:hidden">{role}: </span>
      <span
        aria-hidden="true"
        className={cn(
          "flex size-6 shrink-0 items-center justify-center rounded-full text-caption",
          you ? "bg-success-subtle text-primary" : "bg-border-color text-text",
        )}
      >
        {(you ? viewer : name).charAt(0).toUpperCase()}
      </span>
      <span className="truncate text-body text-text" title={name}>
        {name}
      </span>
    </span>
  );
}

/** The role beside a program's name (design "Role"): 16 px, radius 4, Caption. */
function RoleTag({ program }: { program: ProgramListItem }) {
  return (
    <span
      data-slot="role-tag"
      className={cn(
        "inline-flex h-4 shrink-0 items-center rounded-sm px-2 text-caption whitespace-nowrap",
        program.relation === "COACHED" ? "bg-success-subtle text-primary" : "bg-surface-raised text-text-muted",
      )}
    >
      <span className="-mr-[0.04em]">{rolePill(program)}</span>
    </span>
  );
}

export function ProgramList() {
  const programs = usePrograms();
  const viewer = useMe().data?.email ?? "";
  const remove = useDeleteProgram();
  const copy = useCopyProgram();
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<ProgramListItem | null>(null);
  const [tab, setTab] = useState<ListFilter>("all");
  const [term, setTerm] = useState("");

  const all = programs.data ?? [];
  const counts = filterCounts(all);
  const relation = FILTER_RELATION[tab];
  const inFilter = all.filter((p) => !relation || p.relation === relation);
  const shown = searchPrograms(inFilter, term);
  // Newest first (FR-013).
  const sorted = [...shown].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));

  const duplicate = (program: ProgramListItem) =>
    copy.mutate(program.id, {
      onSuccess: () => toast.success("Copied to your programs."),
      onError: (error) => toast.error(friendlyMessage(error, "duplicate the program")),
    });

  return (
    <div className="flex flex-col gap-4 md:gap-6">
      <div data-slot="page-header" className="flex items-end justify-between">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h1 className="text-h1 text-text">Programs</h1>
          {programs.data && <p className="text-body text-text-muted">{listSummary(all)}</p>}
          {programs.isPending && <Skeleton className="h-5 w-41.75" />}
        </div>
        <Button onClick={() => setCreating(true)}>
          <Icon.Plus />
          New program
        </Button>
      </div>

      {programs.isPending && (
        <SkeletonRegion className="flex flex-col gap-4 md:gap-6">
          <div data-slot="toolbar" className="flex flex-col gap-3 md:h-10 md:flex-row md:items-center">
            <Skeleton className="h-9.5 md:w-80.5" />
            <span className="hidden flex-1 md:block" />
            <Skeleton className="h-10 md:w-70" />
          </div>
          <Skeleton className="h-64" />
        </SkeletonRegion>
      )}
      {programs.isError && (
        <p role="alert" className="text-body text-danger">
          {friendlyMessage(programs.error, "load your programs")}
        </p>
      )}

      {programs.data && (
        <>
          <div data-slot="toolbar" className="flex flex-col gap-3 md:flex-row md:items-center">
            <Segmented
              label="Filter programs"
              className="max-md:w-full max-md:[&>button]:min-w-0 max-md:[&>button]:flex-1 max-md:[&>button]:px-0"
              value={tab}
              onValueChange={(value) => setTab(value as ListFilter)}
              items={[
                { value: "all", label: "All", count: counts.all },
                { value: "owned", label: "Owned", count: counts.owned },
                { value: "shared", label: "Shared", count: counts.shared },
                { value: "coached", label: "Coached", count: counts.coached },
              ]}
            />
            <span className="hidden flex-1 md:block" />
            <SearchField
              aria-label="Search programs"
              placeholder="Search programs"
              className="md:w-70"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
            />
          </div>

          {inFilter.length === 0 && (
            <p className="rounded-lg border border-dashed border-border-color p-8 text-center text-body text-text-muted">{EMPTY[tab]}</p>
          )}
          {inFilter.length > 0 && sorted.length === 0 && (
            <p className="p-8 text-center text-body text-text-muted">No programs match ‘{term.trim()}’.</p>
          )}

          {sorted.length > 0 && (
            <DataTable aria-label="Programs">
              <DataTableHeader className="max-md:hidden">
                <DataTableHeaderRow>
                  <DataTableHead className={COLUMN.name}>Name</DataTableHead>
                  <DataTableHead className={COLUMN.person}>Trainee</DataTableHead>
                  <DataTableHead className={COLUMN.person}>Coach</DataTableHead>
                  <DataTableHead className={cn(COLUMN.updated, "text-text")} aria-sort="descending">
                    Last update ↓
                  </DataTableHead>
                  <DataTableHead className={COLUMN.actions}>
                    <span className="sr-only">Actions</span>
                  </DataTableHead>
                </DataTableHeaderRow>
              </DataTableHeader>
              <DataTableBody>
                {sorted.map((program) => {
                  const youTrain = program.relation === "SHARED" && program.level === "TRAINEE";
                  const youCoach = program.relation === "COACHED";
                  return (
                    <DataTableRow
                      key={program.id}
                      className="max-md:h-auto max-md:gap-2 max-md:py-3 max-md:pr-2 max-md:pl-4 max-md:first:border-t-0"
                    >
                      {/* The card's info column on mobile; on desktop its cells are the row's columns. */}
                      <div className="flex min-w-0 flex-1 flex-col gap-2 md:contents">
                        <DataTableCell className={cn(CELL, COLUMN.name, "flex items-center gap-2")}>
                          <Link
                            className={cn(
                              "relative min-w-0 text-body-strong underline-offset-4 hover:underline [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:inset-x-0 [@media(pointer:coarse)]:after:-inset-y-3",
                              youCoach ? "text-primary" : "text-text",
                            )}
                            title={program.name}
                            to={`/programs/${program.id}`}
                          >
                            <span className="block truncate">{program.name}</span>
                          </Link>
                          <RoleTag program={program} />
                        </DataTableCell>
                        <DataTableCell className={cn(CELL, COLUMN.person, !youTrain && !program.trainee && "max-md:hidden")}>
                          <Person role="Trainee" email={program.trainee} you={youTrain} viewer={viewer} />
                        </DataTableCell>
                        <DataTableCell className={cn(CELL, COLUMN.person, !youCoach && !program.coach && "max-md:hidden")}>
                          <Person role="Coach" email={program.coach} you={youCoach} viewer={viewer} />
                        </DataTableCell>
                        <DataTableCell
                          className={cn(CELL, COLUMN.updated, "flex items-center gap-2 whitespace-nowrap md:flex-col md:items-start md:gap-0")}
                        >
                          <span className="text-body text-text">{formatDate(program.updatedAt)}</span>
                          <span className="text-body-sm text-text-muted">{formatTime(program.updatedAt)}</span>
                        </DataTableCell>
                      </div>
                      <DataTableCell className={cn(CELL, COLUMN.actions, "flex items-center justify-end gap-1")}>
                        {canDuplicate(program) && (
                          <IconButton
                            className="max-md:size-11 max-md:after:inset-0"
                            aria-label={`Duplicate ${program.name}`}
                            disabled={copy.isPending}
                            onClick={() => duplicate(program)}
                          >
                            <Icon.Copy />
                          </IconButton>
                        )}
                        {program.relation !== "SHARED" && !program.readOnly && (
                          <IconButton
                            tone="danger"
                            className="max-md:size-11 max-md:after:inset-0"
                            aria-label={`Delete ${program.name}`}
                            onClick={() => setDeleting(program)}
                          >
                            <Icon.Trash />
                          </IconButton>
                        )}
                      </DataTableCell>
                    </DataTableRow>
                  );
                })}
              </DataTableBody>
            </DataTable>
          )}
        </>
      )}

      {creating && <CreateProgramDialog onClose={() => setCreating(false)} />}
      <ConfirmDialog
        open={deleting !== null}
        title="Delete program?"
        description={`"${deleting?.name}" will be removed from your list.`}
        confirmLabel="Delete"
        onCancel={() => setDeleting(null)}
        onConfirm={() => {
          if (deleting) {
            remove.mutate(deleting.id, {
              onError: (error) => toast.error(friendlyMessage(error, "delete the program")),
            });
          }
          setDeleting(null);
        }}
      />
    </div>
  );
}
