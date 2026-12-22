/** Axis ticks in the steps the design draws. Pure, so the charts place grid lines and labels alike. */

const MANTISSAS = [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8];
const range = (from: number, to: number, step: number) =>
  Array.from({ length: Math.round((to - from) / step) + 1 }, (_, i) => Math.round((from + i * step) * 1e6) / 1e6);

/** Steps in rising order from below `max`: whole numbers from 1 up, then 10, 12, 15, 20… */
function* steps(max: number): Generator<number> {
  for (let power = Math.floor(Math.log10(max)) - 1; ; power++) {
    for (const mantissa of MANTISSAS) {
      const step = Math.round(mantissa * 10 ** power * 1e6) / 1e6;
      if (step < 1 || Number.isInteger(step)) yield step;
    }
  }
}

const TIME_STEPS = [1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 14400, 28800, 86400];

/** From zero in at most four steps: 14.1 → 0, 4, 8, 12, 16. */
export function zeroTicks(max: number, kind: "number" | "count" | "time" = "number"): number[] {
  if (!(max > 0)) return [0, 1];
  const candidates = kind === "time" ? TIME_STEPS : steps(max);
  for (const step of candidates) {
    if (kind === "count" && step < 1) continue;
    const count = Math.ceil(max / step - 1e-9);
    if (count <= 4) return range(0, count * step, step);
  }
  return [0, max];
}

/**
 * Around a line that does not start at zero, in at most six steps, with half a step free above the
 * highest point for its label: 104 to 118.4 → 100, 105 … 125.
 */
export function lineTicks(min: number, max: number): number[] {
  if (!Number.isFinite(min) || !Number.isFinite(max)) return [0, 1];
  for (const step of [1, 2, 5, 10, 20, 50, 100, 200, 500, 1000]) {
    const from = Math.floor(min / step) * step;
    const to = Math.ceil((max + step / 2) / step) * step;
    if ((to - from) / step <= 6) return range(from, to, step);
  }
  return [min, max];
}

/** RPE from 5 to 10, or from lower when the data goes there. */
export const rpeTicks = (min: number): number[] => range(Math.min(5, Math.floor(min)), 10, 1);
