import { useEffect, useState } from "react";
import { useExerciseSearch } from "../api/exercises";
import { friendlyMessage } from "../lib/errorMessages";
import { Modal } from "./Modal";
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
      {results.data?.length === 0 && <p className="text-muted-foreground">No exercises found</p>}
      <ul className="max-h-72 overflow-y-auto">
        {results.data?.map((exercise) => (
          <li key={exercise.id}>
            <button
              type="button"
              disabled={taken.has(exercise.id)}
              className="w-full rounded px-2 py-1 text-left text-sm hover:bg-muted disabled:opacity-40"
              onClick={() => {
                onPick(exercise.id, exercise.name);
                onClose();
              }}
            >
              {exercise.name}
              {taken.has(exercise.id) && " (already in this block)"}
            </button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}
