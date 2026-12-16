import type { Block, UnitSystem } from "@pwr-bldr/shared";
import { useId, useState } from "react";
import { ConfirmDialog } from "./ConfirmDialog";
import { type Editing, ProgramTable } from "./ProgramTable";
import { Button } from "./ui/button";
import { Card } from "./ui/card";
import { Textarea } from "./ui/textarea";

export function BlockCard({ block, unitSystem, editing }: { block: Block; unitSystem: UnitSystem; editing?: Editing }) {
  const [deleting, setDeleting] = useState(false);
  const notesId = useId();

  return (
    <Card role="article" className="gap-3 p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h4 className="font-semibold">{block.title}</h4>
          {block.description && <p className="text-sm text-muted-foreground">{block.description}</p>}
        </div>
        {editing && (
          <Button size="sm" variant="destructive" aria-label={`Delete block ${block.title}`} onClick={() => setDeleting(true)}>
            Delete block
          </Button>
        )}
      </div>

      <ProgramTable block={block} unitSystem={unitSystem} editing={editing} />

      <div className="border-t border-border pt-3">
        {editing ? (
          <>
            <label htmlFor={notesId} className="text-sm font-medium">
              Notes
            </label>
            <Textarea
              id={notesId}
              maxLength={5000}
              value={block.notes}
              onChange={(e) => editing.dispatch({ type: "setNotes", ...editing.at, notes: e.target.value })}
            />
          </>
        ) : (
          <>
            <p className="text-sm font-medium">Notes</p>
            <p className="text-sm whitespace-pre-wrap text-muted-foreground">{block.notes || "No notes."}</p>
          </>
        )}
      </div>

      <ConfirmDialog
        open={deleting}
        title="Delete block?"
        description={`"${block.title}" and its exercises will be removed when you save.`}
        confirmLabel="Delete"
        onCancel={() => setDeleting(false)}
        onConfirm={() => {
          setDeleting(false);
          editing?.dispatch({ type: "removeBlock", ...editing.at });
        }}
      />
    </Card>
  );
}
