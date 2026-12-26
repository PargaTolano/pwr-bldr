import { useEffect, useState } from "react";
import { useExerciseSearch } from "../api/exercises";
import { friendlyMessage } from "../lib/errorMessages";
import { CreateExerciseDialog } from "./CreateExerciseDialog";
import { ExerciseDetailDialog } from "./ExerciseDetailDialog";
import { Icon } from "./Icon";
import { Modal } from "./Modal";
import { Badge } from "./ui/badge";
import { Button } from "./ui/button";
import { SearchField } from "./ui/search-field";
import { Skeleton, SkeletonRegion } from "./ui/skeleton";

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
      classNames={{ header: "pb-3", body: `max-h-[388px] ${results.isPending ? "gap-1" : "gap-0"} px-4 pb-2`, footer: "gap-3 rounded-none" }}
      subheader={
        <div className="shrink-0 px-6 pb-3">
          <SearchField
            data-autofocus
            aria-label="Search exercises"
            placeholder="Search exercises"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
        </div>
      }
      footer={
        <>
          <p className="min-w-0 flex-1 text-body-sm text-text-muted">Can&apos;t find it? Add your own.</p>
          <Button variant="secondary" onClick={() => setCreating(true)}>
            <Icon.Plus />
            Create exercise
          </Button>
        </>
      }
    >
      {results.isError && (
        <p role="alert" className="px-2 text-body text-danger">
          {friendlyMessage(results.error, "search exercises")}
        </p>
      )}
      {results.isPending && (
        <SkeletonRegion className="flex flex-col gap-1">
          {Array.from({ length: 8 }, (_, i) => (
            <Skeleton key={i} className="h-11 shrink-0" />
          ))}
        </SkeletonRegion>
      )}
      {results.data?.length === 0 && <p className="px-2 text-body text-text-muted">No exercises found</p>}
      <ul className="flex flex-col gap-1">
        {results.data?.map((exercise) => (
          <li
            key={exercise.id}
            data-slot="exercise-option"
            className="group flex h-11 shrink-0 items-center gap-2 rounded-md pr-2 pl-3 hover:bg-surface-raised"
          >
            <button
              type="button"
              disabled={taken.has(exercise.id)}
              className="flex h-full min-w-0 flex-1 items-center gap-2 rounded-md text-left text-body text-text outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-40"
              onClick={() => {
                onPick(exercise.id, exercise.name);
                onClose();
              }}
            >
              <span className="truncate" title={exercise.name}>
                {exercise.name}
              </span>{" "}
              <Badge className="group-hover:bg-surface">{exercise.equipment ?? "no equipment"}</Badge>{" "}
              {exercise.custom && <Badge className="group-hover:bg-surface">Custom</Badge>}
              {taken.has(exercise.id) && <span className="truncate text-body-sm">{` (${takenNote})`}</span>}
            </button>
            <button
              type="button"
              aria-label={`Details of ${exercise.name}`}
              className="relative shrink-0 rounded-sm text-label text-text-muted outline-none group-hover:text-primary hover:text-primary focus-visible:text-primary focus-visible:ring-2 focus-visible:ring-focus [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-x-2 [@media(pointer:coarse)]:after:-inset-y-3.5 [@media(pointer:coarse)]:after:content-['']"
              onClick={() => setDetails(exercise.id)}
            >
              Details
            </button>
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
