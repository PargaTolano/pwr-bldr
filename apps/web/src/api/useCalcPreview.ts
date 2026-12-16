import type { CalcPreviewInput, CalcPreviewResult } from "@pwr-bldr/shared";
import { useEffect, useMemo } from "react";
import { calcKey, type Draft, type DraftAction } from "../lib/draftReducer";
import { api } from "./client";

/** The sets of the draft that need a weight or RPE calculated. */
function previewRequest(draft: Draft): CalcPreviewInput | null {
  if (!draft) return null;
  const rows: CalcPreviewInput["rows"] = [];
  for (const block of draft.weeks.flatMap((w) => w.days).flatMap((d) => d.blocks)) {
    const column = (type: string) => block.columns.find((c) => c.type === type);
    const weight = column("WEIGHT");
    const reps = column("REPS");
    const rpe = column("RPE");
    for (const exercise of block.exercises) {
      for (const set of exercise.sets) {
        const value = (id?: string | null) => (id ? (set.values[id]?.value ?? undefined) : undefined);
        const percentage = value(weight?.boundPercentageColumnClientId);
        const computeRpe = !!rpe && set.values[rpe.clientId]?.source === "computed";
        if (!exercise.exerciseId || (percentage === undefined && !computeRpe)) continue;
        const repsValue = value(reps?.clientId);
        rows.push({
          key: calcKey(block, exercise, set),
          exerciseId: exercise.exerciseId,
          percentage: percentage !== undefined && percentage > 0 ? percentage : undefined,
          weight: percentage === undefined ? value(weight?.clientId) : undefined,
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

export function useCalcPreview(draft: Draft, dispatch: (action: DraftAction) => void) {
  // The request holds only inputs, so applying results does not trigger another call.
  const request = useMemo(() => JSON.stringify(previewRequest(draft)), [draft]);

  useEffect(() => {
    if (request === "null") return;
    let stale = false;
    const timer = setTimeout(() => {
      api<{ results: CalcPreviewResult[] }>("POST", "/calc/preview", JSON.parse(request))
        .then(({ results }) => {
          if (!stale) dispatch({ type: "applyCalc", results });
        })
        // Invalid input is already highlighted, and Save recalculates on the server.
        .catch(() => {});
    }, 300);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [request, dispatch]);
}
