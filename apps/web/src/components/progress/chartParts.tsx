/** Geometry and text shared by the four charts (design "Plot"). */

/** Plot insets: 20 px above for the top label, 30 px below for the axis, 10 px right. */
export const MARGIN = { top: 20, right: 10, bottom: 0, left: 0 };
/**
 * A line ends 10 px from the card's content edge, so its last label reaches past that edge. The line
 * charts are 16 px wider than the content, with that much more margin, so the label is not dropped.
 */
export const LINE_MARGIN = { ...MARGIN, right: MARGIN.right + 16 };
export const LINE_WIDTH = "w-[calc(100%+16px)]";
/** The y axis takes 40 px, more only when a label needs it. Labels end 8 px before the plot. */
export const yAxisWidth = (labels: string[]) => Math.max(40, 12 + Math.ceil(Math.max(0, ...labels.map((l) => l.length)) * 6.5));

/** Text inside a plot: the Caption size, drawn regular and without extra letter spacing. */
export const PLOT_TEXT = "text-caption font-normal tracking-normal";

const tick = { fill: "var(--text-muted)", className: PLOT_TEXT };
/** Labels are thinned evenly from the first one so that they never touch (FR-051). */
export const X_AXIS = {
  dataKey: "label",
  height: 30,
  tickLine: false,
  axisLine: false,
  tickMargin: 8,
  interval: "equidistantPreserveStart",
  minTickGap: 16,
  tick,
} as const;
export const Y_AXIS = { tickLine: false, axisLine: false, tickMargin: 2, interval: 0, tick } as const;

/** Bars fill 44% of their band and are at most 40 px wide. */
export const BARS = { barCategoryGap: "28%", maxBarSize: 40 } as const;

/** A dot of a line: 8 px, ringed in the card's colour. */
export const DOT = { r: 4, fill: "var(--primary)", stroke: "var(--surface)", strokeWidth: 2 } as const;

/** A bar with 4 px rounded top corners. */
export function barPath(x: number, y: number, width: number, height: number): string {
  const r = Math.min(4, width / 2, height);
  return `M${x},${y + height}V${y + r}Q${x},${y} ${x + r},${y}H${x + width - r}Q${x + width},${y} ${x + width},${y + r}V${y + height}Z`;
}
