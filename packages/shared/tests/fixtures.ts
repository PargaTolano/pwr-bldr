import type { Block, Program } from "../src";

export const uid = (n: number) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
export const COL = { reps: uid(3), pct: uid(4), weight: uid(5), rpe: uid(6), rir: uid(7) };
export const SQUAT = uid(901);

export const block = (over: Partial<Block> = {}): Block => ({
  title: "Main lift",
  notes: "",
  columns: [
    { clientId: COL.reps, name: "Reps", type: "REPS" },
    { clientId: COL.pct, name: "%1RM", type: "PERCENTAGE" },
    { clientId: COL.weight, name: "Weight", type: "WEIGHT" },
    { clientId: COL.rpe, name: "RPE", type: "RPE" },
    { clientId: COL.rir, name: "RIR", type: "RIR" },
  ],
  exercises: [],
  ...over,
});

export const program = (over: Partial<Program> = {}): Program => ({
  name: "Strength",
  unitSystem: "METRIC",
  dayLabeling: "NUMBERED",
  oneRepMaxes: [],
  weeks: [{ days: [{ type: "TRAINING", blocks: [block()] }] }],
  ...over,
});
