import { useEffect, useState } from "react";
import { useExerciseSearch } from "../api/exercises";
import { friendlyMessage } from "../lib/errorMessages";
import { CreateExerciseDialog } from "./CreateExerciseDialog";
import { ExerciseDetailDialog } from "./ExerciseDetailDialog";
import { Modal } from "./Modal";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { SearchField } from "./ui/search-field";

interface Props {
  /** Exercises already in the block: each may appear only once. */
  taken: Set<string>;
  /** Why a taken exercise cannot be picked. */
  takenNote?: string;
  onClose: () => void;
  onPick: (id: string, name: string) => void;
}

export function ExercisePicker({ taken, takenNote = "already in this block", onClose, onPick }: Props) {
  const [text, setText] = useState("");
  const [query, setQuery] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setQuery(text.trim()), 200);
    return () => clearTimeout(timer);
  }, [text]);
  const results = useExerciseSearch(query);
  const [creating, setCreating] = useState(false);
  const [details, setDetails] = useState<string | null>(null);

  return (
    <Modal
      open
      onClose={onClose}
      title="Choose exercise"
      footer={
        <>
          <p className="mr-auto text-body-sm text-text-muted">Can&apos;t find it? Add your own.</p>
          <Button variant="secondary" onClick={() => setCreating(true)}>
            Create exercise
          </Button>
        </>
      }
    >
      <SearchField
        autoFocus
        aria-label="Search exercises"
        placeholder="Search exercises"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {results.isError && <p role="alert">{friendlyMessage(results.error, "search exercises")}</p>}
      {results.data?.length === 0 && <p className="text-text-muted">No exercises found</p>}
      <ul className="max-h-72 shrink-0 overflow-y-auto">
        {results.data?.map((exercise) => (
          <li key={exercise.id} className="flex items-center gap-1">
            <button
              type="button"
              disabled={taken.has(exercise.id)}
              className="flex min-h-8 min-w-0 flex-1 items-center gap-2 rounded-md px-2 py-1 text-left text-body hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-40 [@media(pointer:coarse)]:min-h-11"
              onClick={() => {
                onPick(exercise.id, exercise.name);
                onClose();
              }}
            >
              <span className="truncate" title={exercise.name}>
                {exercise.name}
              </span>{" "}
              <Badge>{exercise.equipment ?? "no equipment"}</Badge>{" "}
              {exercise.custom && <Badge>Custom</Badge>}
              {taken.has(exercise.id) && <span className="text-body-sm">{` (${takenNote})`}</span>}
            </button>
            <Button variant="ghost" aria-label={`Details of ${exercise.name}`} onClick={() => setDetails(exercise.id)}>
              Details
            </Button>
          </li>
        ))}
      </ul>
      {details && <ExerciseDetailDialog id={details} onClose={() => setDetails(null)} />}
      {creating && (
        <CreateExerciseDialog
          onClose={() => setCreating(false)}
          onCreated={(id, name) => {
            onPick(id, name);
            onClose();
          }}
        />
      )}
    </Modal>
  );
}
