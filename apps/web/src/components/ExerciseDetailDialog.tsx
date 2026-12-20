import { useState } from "react";
import { useExercise } from "../api/exercises";
import { friendlyMessage } from "../lib/errorMessages";
import { Icon } from "./Icon";
import { Modal } from "./Modal";
import { Badge } from "./ui/badge";

const FRAME = "aspect-[27/20] w-full rounded-md border border-border-color bg-surface-sunken";

function ExecutionImage({ src, alt }: { src: string; alt: string }) {
  const [failed, setFailed] = useState(false);
  return failed ? (
    <div className={`${FRAME} flex items-center justify-center text-text`}>
      <Icon.Image />
      <span className="sr-only">Image unavailable</span>
    </div>
  ) : (
    <img src={src} alt={alt} className={`${FRAME} object-cover`} onError={() => setFailed(true)} />
  );
}

const TAG = "h-6 rounded-sm px-2 py-1";

export function ExerciseDetailDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const { data, error } = useExercise(id);
  const equipment = !data?.equipment || data.equipment === "body only" ? "No equipment required" : data.equipment;
  const muscles = [...new Set(data?.primaryMuscles ?? [])];

  return (
    <Modal
      open
      onClose={onClose}
      title={data?.name ?? "Exercise"}
      classNames={{ header: "gap-2 pb-1", body: "gap-5" }}
      subheader={
        data && (
          <ul aria-label="Equipment, muscles and mechanic" className="flex shrink-0 flex-wrap gap-2 px-6 pb-4">
            <li>
              <Badge className={TAG}>{equipment}</Badge>
            </li>
            {muscles.map((muscle) => (
              <li key={muscle}>
                <Badge tone="success" className={TAG}>
                  {muscle}
                </Badge>
              </li>
            ))}
            {data.mechanic && (
              <li>
                <Badge className={TAG}>{data.mechanic}</Badge>
              </li>
            )}
          </ul>
        )
      }
    >
      {error && (
        <p role="alert" className="text-body text-danger">
          {friendlyMessage(error, "load the exercise")}
        </p>
      )}
      {!data && !error && <p className="text-body text-text-muted">Loading…</p>}
      {data && (
        <>
          {data.images.length > 0 && (
            <div className="grid grid-cols-3 gap-3">
              {data.images.map((src, i) => (
                <ExecutionImage key={src} src={src} alt={`${data.name}, position ${i + 1}`} />
              ))}
            </div>
          )}
          <section className="flex flex-col gap-3">
            <h3 className="text-caption text-text-muted uppercase">Instructions</h3>
            <ol className="flex flex-col gap-3">
              {data.instructions.map((step, i) => (
                <li key={i} className="flex items-start gap-3 text-body text-text">
                  <span
                    aria-hidden="true"
                    className="flex size-5 shrink-0 items-center justify-center rounded-full bg-surface-raised text-caption text-primary"
                  >
                    {i + 1}
                  </span>
                  <span className="min-w-0 flex-1">{step}</span>
                </li>
              ))}
            </ol>
          </section>
        </>
      )}
    </Modal>
  );
}
