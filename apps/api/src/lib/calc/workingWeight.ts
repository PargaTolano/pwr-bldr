import { round1 } from "./round";

export const workingWeight = (oneRepMax: number, percentage: number): number =>
  round1((oneRepMax * percentage) / 100);
