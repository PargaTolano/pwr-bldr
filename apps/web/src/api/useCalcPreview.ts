import { type CalcPreviewInput, type CalcPreviewResult, linkAnchor } from "@pwr-bldr/shared";
import { useEffect, useMemo, useRef } from "react";
import { calcKey, type Draft, type DraftAction } from "../lib/draftReducer";
import { api } from "./client";

/** The sets of the draft that need a weight or RPE calculated. */
function previewRequest(draft: Draft): CalcPreviewInput | null {
  if (!draft) return null;
  const rows: CalcPreviewInput["rows"] = [];
  for (const block of draft.weeks.flatMap((w) => w.days).flatMap((d) => d.blocks)) {
    const column = (type: string) => block.columns.find((c) => c.type === type);
    const weight = column("WEIGHT");
    const percentageColumn = column("PERCENTAGE");
    const reps = column("REPS");
    const rpe = column("RPE");
    for (const exercise of block.exercises) {
      for (const set of exercise.sets) {
        const value = (id?: string) => (id ? (set.values[id]?.value ?? undefined) : undefined);
        const linked = linkAnchor(block, set);
        const percentage = linked === "percentage" ? value(percentageColumn?.clientId) : undefined;
        const typedWeight = linked === "percentage" ? undefined : value(weight?.clientId);
        // Values still being typed must not make the API reject the whole request.
        const anchor =
          linked === "percentage" ? (percentage! > 0 ? linked : "none")
          : linked === "weight" ? (typedWeight! >= 0 ? linked : "none")
          : linked;
        const computeRpe = !!rpe && set.values[rpe.clientId]?.source === "computed";
        if (!exercise.exerciseId || (anchor === "none" && !computeRpe)) continue;
        const repsValue = value(reps?.clientId);
        rows.push({
          key: calcKey(block, exercise, set),
          exerciseId: exercise.exerciseId,
          anchor,
          percentage: anchor === "percentage" ? percentage : undefined,
          weight: typedWeight !== undefined && typedWeight >= 0 ? typedWeight : undefined,
          reps: repsValue !== undefined && Number.isInteger(repsValue) && repsValue > 0 ? repsValue : undefined,
          rpeMode: computeRpe ? "computed" : "none",
        });
      }
    }
  }
  if (rows.length === 0) return null;
  return {
    unitSystem: draft.unitSystem,
    oneRepMaxes: draft.oneRepMaxes
      .filter((orm) => orm.value > 0)
      .map(({ exerciseId, value }) => ({ exerciseId, value })),
    rows,
  };
}

/** The computed cells still waiting for a value. */
function emptyCells(draft: Draft): string {
  const blocks = draft?.weeks.flatMap((w) => w.days).flatMap((d) => d.blocks) ?? [];
  return blocks
    .flatMap((block) => block.exercises)
    .flatMap((exercise) => exercise.sets)
    .flatMap((set) =>
      Object.entries(set.values)
        .filter(([, c]) => c.source === "computed" && c.value === null && !c.missingOneRepMax)
        .map(([columnId]) => `${set.id}:${columnId}`),
    )
    .join();
}

export function useCalcPreview(draft: Draft, dispatch: (action: DraftAction) => void) {
  // The request holds only inputs, so applying results does not trigger another call.
  const request = useMemo(() => JSON.stringify(previewRequest(draft)), [draft]);

  // A cell can be emptied without changing any input (clearing a calculated RPE).
  const empty = useMemo(() => emptyCells(draft), [draft]);
  const answered = useRef("");

  useEffect(() => {
    if (request === "null" || (empty === "" && request === answered.current)) return;
    let stale = false;
    const timer = setTimeout(() => {
      api<{ results: CalcPreviewResult[] }>("POST", "/calc/preview", JSON.parse(request))
        .then(({ results }) => {
          if (stale) return;
          answered.current = request;
          dispatch({ type: "applyCalc", results });
        })
        // Invalid input is already highlighted, and Save recalculates on the server.
        .catch(() => {});
    }, 300);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [request, empty, dispatch]);
}
