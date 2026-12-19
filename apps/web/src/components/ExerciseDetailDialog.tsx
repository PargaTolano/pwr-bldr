import { useState } from "react";
import { useExercise } from "../api/exercises";
import { friendlyMessage } from "../lib/errorMessages";
import { Modal } from "./Modal";
import { Badge } from "./ui/badge";

function ExecutionImage({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <div className="flex aspect-video items-center justify-center rounded bg-surface-sunken text-body text-text-muted">
      Image unavailable
    </div>
  ) : (
    <img src={src} alt={alt} className="w-full rounded" onError={() => setFailed(true)} />
  );
}

export function ExerciseDetailDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { data, error } = useExercise(id);
  const equipment = data?.equipment;
  const tags = [...new Set([...(data?.primaryMuscles ?? []), data?.mechanic].filter((tag): tag is string => !!tag))];

  return (
    <Modal open onClose={onClose} title={data?.name ?? "Exercise"}>
      {error && <p role="alert">{friendlyMessage(error, "load the exercise")}</p>}
      {!data && !error && <p>Loading…</p>}
      {data && (
        <>
          {tags.length > 0 && (
            <ul aria-label="Muscles and mechanic" className="flex flex-wrap gap-2">
              {tags.map((tag) => (
                <li key={tag}>
                  <Badge>{tag}</Badge>
                </li>
              ))}
            </ul>
          )}
          <section>
            <h3 className="text-h3 text-text">Instructions</h3>
            <ol className="list-decimal space-y-1 pl-5 text-body">
              {data.instructions.map((step, i) => (
                <li key={i}>{step}</li>
              ))}
            </ol>
          </section>
          <div className="grid gap-2 sm:grid-cols-2">
            {data.images.map((src, i) => (
              <ExecutionImage key={src} src={src} alt={`${data.name}, position ${i + 1}`} />
            ))}
          </div>
          <section>
            <h3 className="text-h3 text-text">Equipment</h3>
            <p className="text-body">
              {!equipment || equipment === "body only" ? "No equipment required" : equipment}
            </p>
          </section>
        </>
      )}
    </Modal>
  );
}
