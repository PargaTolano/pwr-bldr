import type { ProgramListItem } from "@pwr-bldr/shared";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { useDeleteProgram, usePrograms } from "../api/programs";
import { useCopyProgram } from "../api/shares";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { CreateProgramDialog } from "../components/CreateProgramDialog";
import { Icon } from "../components/Icon";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { SearchField } from "../components/ui/search-field";
import { Segmented } from "../components/ui/segmented";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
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

/** A person as an initial avatar and their email, "You" for the viewer, or a dash when there is none. */
function Person({ email: other, you }: { email: string | null; you?: boolean }) {
  const email = you ? "You" : other;
  if (!email) return <span className="text-text-muted">—</span>;
  return (
    <span className="flex items-center gap-2 min-w-0">
      <span aria-hidden="true" className="flex size-6 shrink-0 items-center justify-center rounded-full bg-surface-raised text-body-sm text-text">
        {email.charAt(0).toUpperCase()}
      </span>
      <span className="max-w-56 truncate text-body text-text" title={email}>
        {email}
      </span>
    </span>
  );
}

export function ProgramList() {
  const programs = usePrograms();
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
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex flex-col gap-1">
          <h1 className="text-h1 text-text">Programs</h1>
          {programs.data && <p className="text-body text-text-muted">{listSummary(all)}</p>}
        </div>
        <Button onClick={() => setCreating(true)}>
          <Icon.Plus />
          New program
        </Button>
      </div>

      {programs.isPending && <p className="text-body text-text-muted">Loading…</p>}
      {programs.isError && (
        <p role="alert" className="text-body text-danger">
          {friendlyMessage(programs.error, "load your programs")}
        </p>
      )}

      {programs.data && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <Segmented
              label="Filter programs"
              value={tab}
              onValueChange={(value) => setTab(value as ListFilter)}
              items={[
                { value: "all", label: "All", count: counts.all },
                { value: "owned", label: "Owned", count: counts.owned },
                { value: "shared", label: "Shared", count: counts.shared },
                { value: "coached", label: "Coached", count: counts.coached },
              ]}
            />
            <span className="flex-1" />
            <SearchField
              aria-label="Search programs"
              placeholder="Search programs"
              className="w-full max-w-64"
              value={term}
              onChange={(e) => setTerm(e.target.value)}
            />
          </div>

          {inFilter.length === 0 && (
            <p className="rounded-lg border border-dashed border-border-color p-8 text-center text-text-muted">{EMPTY[tab]}</p>
          )}
          {inFilter.length > 0 && sorted.length === 0 && (
            <p className="p-8 text-center text-text-muted">No programs match ‘{term.trim()}’.</p>
          )}

          {sorted.length > 0 && (
            <div className="overflow-x-auto rounded-lg border border-border-color bg-surface">
              <Table className="w-full min-w-[720px] text-left text-body">
                <TableHeader>
                  <TableRow className="border-b border-border-color bg-surface-sunken">
                    <TableHead className="px-4 py-2 text-caption text-text-muted">Name</TableHead>
                    <TableHead className="px-4 py-2 text-caption text-text-muted">Trainee</TableHead>
                    <TableHead className="px-4 py-2 text-caption text-text-muted">Coach</TableHead>
                    <TableHead className="px-4 py-2 text-caption text-text-muted">Last update ↓</TableHead>
                    <TableHead className="px-4 py-2">
                      <span className="sr-only">Actions</span>
                    </TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {sorted.map((program) => (
                    <TableRow key={program.id} className="border-b border-border-color hover:bg-surface-raised">
                      <TableCell className="px-4 py-3">
                        <div className="flex flex-wrap items-center gap-2">
                          <Link className="max-w-80 [@media(pointer:coarse)]:py-3 truncate text-body-strong text-text underline-offset-4 hover:underline" title={program.name} to={`/programs/${program.id}`}>
                            {program.name}
                          </Link>
                          <Badge tone="neutral">{rolePill(program)}</Badge>
                        </div>
                      </TableCell>
                      <TableCell className="px-4 py-3">
                        <Person email={program.trainee} you={program.relation === "SHARED" && program.level === "TRAINEE"} />
                      </TableCell>
                      <TableCell className="px-4 py-3">
                        <Person email={program.coach} you={program.relation === "COACHED"} />
                      </TableCell>
                      <TableCell className="px-4 py-3 whitespace-nowrap">
                        <span className="block text-body text-text">{formatDate(program.updatedAt)}</span>
                        <span className="block text-body-sm text-text-muted">{formatTime(program.updatedAt)}</span>
                      </TableCell>
                      <TableCell className="px-4 py-3">
                        <div className="flex items-center justify-end gap-1">
                          {canDuplicate(program) && (
                            <Button
                              variant="ghost"
                              size="icon-sm"
                              aria-label={`Duplicate ${program.name}`}
                              disabled={copy.isPending}
                              onClick={() => duplicate(program)}
                            >
                              <Icon.Copy />
                            </Button>
                          )}
                          {program.relation !== "SHARED" && (
                            <Button
                              variant="danger"
                              size="icon-sm"
                              aria-label={`Delete ${program.name}`}
                              onClick={() => setDeleting(program)}
                            >
                              <Icon.Trash2 />
                            </Button>
                          )}
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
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
