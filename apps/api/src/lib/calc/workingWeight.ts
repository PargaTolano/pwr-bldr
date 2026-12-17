import { round4 } from "./round";

export const workingWeight = (oneRepMax: number, percentage: number): number =>
  round4((oneRepMax * percentage) / 100);
