import type { ProgramListItem } from "@pwr-bldr/shared";
import { useState } from "react";
import { Link } from "react-router";
import { toast } from "sonner";
import { useDeleteProgram, usePrograms } from "../api/programs";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { CreateProgramDialog } from "../components/CreateProgramDialog";
import { Button } from "../components/ui/button";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { friendlyMessage } from "../lib/errorMessages";

const formatDate = (iso: string) =>
  new Date(iso).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });

export function ProgramList() {
  const programs = usePrograms();
  const remove = useDeleteProgram();
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<ProgramListItem | null>(null);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-semibold">Programs</h1>
        <Button onClick={() => setCreating(true)}>New program</Button>
      </div>

      {programs.isPending && <p>Loading…</p>}
      {programs.isError && (
        <p role="alert">{friendlyMessage(programs.error, "load your programs")}</p>
      )}
      {programs.data?.length === 0 && (
        <p className="rounded-lg border border-dashed border-border p-8 text-center text-muted-foreground">
          No programs yet. Create your first one.
        </p>
      )}
      {programs.data && programs.data.length > 0 && (
        <div>
          <Table className="w-full text-left text-sm">
            <TableHeader className="text-muted-foreground">
              <TableRow className="border-b border-border">
                <TableHead className="p-2 font-medium">Name</TableHead>
                <TableHead className="p-2 font-medium">Trainee</TableHead>
                <TableHead className="p-2 font-medium">Coach</TableHead>
                <TableHead className="p-2 font-medium">Last update</TableHead>
                <TableHead className="p-2">
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {programs.data.map((program) => (
                <TableRow key={program.id} className="border-b border-border">
                  <TableCell className="p-2">
                    <Link className="font-medium underline" to={`/programs/${program.id}`}>
                      {program.name}
                    </Link>
                  </TableCell>
                  <TableCell className="p-2">{program.trainee ?? "—"}</TableCell>
                  <TableCell className="p-2">{program.coach ?? "—"}</TableCell>
                  <TableCell className="p-2 whitespace-nowrap">{formatDate(program.updatedAt)}</TableCell>
                  <TableCell className="p-2 text-right">
                    <Button
                      variant="destructive"
                      size="sm"
                      aria-label={`Delete ${program.name}`}
                      onClick={() => setDeleting(program)}
                    >
                      Delete
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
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
