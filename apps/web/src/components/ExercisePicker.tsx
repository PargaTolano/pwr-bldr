import { useEffect, useState } from "react";
import { useExerciseSearch } from "../api/exercises";
import { friendlyMessage } from "../lib/errorMessages";
import { CreateExerciseDialog } from "./CreateExerciseDialog";
import { ExerciseDetailDialog } from "./ExerciseDetailDialog";
import { Modal } from "./Modal";
import { Button } from "./ui/button";
import { Input } from "./ui/input";

interface Props {
  /** Exercises already in the block: each may appear only once. */
  taken: Set<string>;
  onClose: () => void;
  onPick: (id: string, name: string) => void;
}

export function ExercisePicker({ taken, onClose, onPick }: Props) {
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
    <Modal open onClose={onClose} title="Choose an exercise">
      <Input
        autoFocus
        aria-label="Search exercises"
        placeholder="Search exercises"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {results.isError && <p role="alert">{friendlyMessage(results.error, "search exercises")}</p>}
      {results.data?.length === 0 && <p className="text-text-muted">No exercises found</p>}
      <ul className="max-h-72 overflow-y-auto">
        {results.data?.map((exercise) => (
          <li key={exercise.id} className="flex items-center gap-1">
            <button
              type="button"
              disabled={taken.has(exercise.id)}
              className="flex-1 rounded px-2 py-1 text-left text-body hover:bg-surface-sunken disabled:opacity-40"
              onClick={() => {
                onPick(exercise.id, exercise.name);
                onClose();
              }}
            >
              {exercise.name}
              <span className="ml-2 text-body-sm text-text-muted">
                {exercise.equipment ?? "no equipment"}
              </span>
              {exercise.custom && <span className="ml-2 rounded bg-surface-sunken px-1 text-body-sm">Custom</span>}
              {taken.has(exercise.id) && " (already in this block)"}
            </button>
            <Button size="sm" variant="ghost" aria-label={`Details of ${exercise.name}`} onClick={() => setDetails(exercise.id)}>
              Details
            </Button>
          </li>
        ))}
      </ul>
      <Button variant="outline" onClick={() => setCreating(true)}>
        Create exercise
      </Button>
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
