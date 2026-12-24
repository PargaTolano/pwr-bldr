import {
  type CalcPreviewInput,
  type CalcPreviewResult,
  defaultUnits,
  fromKg,
  type Program,
  type RoundingStep,
  roundToStep,
  toKg,
  type WeightUnit,
} from "@pwr-bldr/shared";
import { useEffect, useMemo, useState } from "react";
import { calcKey } from "../lib/draftReducer";
import { api } from "./client";

/**
 * The calculation rows for computed RPE that rounding changes: a set whose RPE is computed, in a
 * block the viewer rounds, uses the weight as the viewer sees it (004 FR-032, research R8).
 */
export function roundedRpeRequest(
  program: Program,
  rounding: Record<string, RoundingStep>,
  unit: WeightUnit,
): CalcPreviewInput | null {
  const rows: CalcPreviewInput["rows"] = [];
  for (const block of program.weeks.flatMap((w) => w.days).flatMap((d) => d.blocks)) {
    const step = block.id ? rounding[block.id] : undefined;
    const weight = block.columns.find((c) => c.type === "WEIGHT");
    const reps = block.columns.find((c) => c.type === "REPS");
    const rpe = block.columns.find((c) => c.type === "RPE");
    if (step === undefined || !weight || !rpe) continue;
    for (const exercise of block.exercises) {
      if (!exercise.exerciseId) continue;
      for (const set of exercise.sets) {
        const rpeCell = set.values[rpe.clientId];
        const kg = set.values[weight.clientId]?.value;
        const repsValue = reps ? set.values[reps.clientId]?.value : undefined;
        if (rpeCell?.source !== "computed" || typeof kg !== "number" || !repsValue) continue;
        const shown = roundToStep(fromKg(kg, unit), step);
        rows.push({
          key: calcKey(block, exercise, set),
          exerciseId: exercise.exerciseId,
          anchor: "none",
          weight: toKg(shown, unit),
          reps: repsValue,
          rpeMode: "computed",
        });
      }
    }
  }
  if (rows.length === 0) return null;
  return {
    oneRepMaxes: program.oneRepMaxes.flatMap(({ exerciseId, value }) => (value === null ? [] : [{ exerciseId, value }])),
    rows,
  };
}

/** The viewer's computed RPE values for rounded weights, from one debounced request (research R8). */
export function useRoundedRpe(
  program: Program | null,
  rounding: Record<string, RoundingStep>,
  unitSystem: Program["unitSystem"],
): ReadonlyMap<string, number | null> {
  const unit = defaultUnits(unitSystem).weight;
  const request = useMemo(() => {
    if (!program || Object.keys(rounding).length === 0) return "null";
    return JSON.stringify(roundedRpeRequest(program, rounding, unit));
  }, [program, rounding, unit]);
  const [results, setResults] = useState<ReadonlyMap<string, number | null>>(new Map());

  useEffect(() => {
    if (request === "null") {
      setResults(new Map());
      return;
    }
    let stale = false;
    const timer = setTimeout(() => {
      api<{ results: CalcPreviewResult[] }>("POST", "/calc/preview", JSON.parse(request))
        .then(({ results: answers }) => {
          if (stale) return;
          setResults(new Map(answers.map((answer) => [answer.key, answer.rpe ?? null])));
        })
        .catch(() => {});
    }, 300);
    return () => {
      stale = true;
      clearTimeout(timer);
    };
  }, [request]);

  return results;
}
