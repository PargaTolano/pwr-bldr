import { type DistanceUnit, fromKg, fromMeters, type Period, type ProgressMetric, type WeightUnit } from "@pwr-bldr/shared";
import { formatDistance, formatLoad, formatPower, formatTime, formatVolume, num } from "./progressFormat";

export interface Units {
  weight: WeightUnit;
  distance: DistanceUnit;
}

export const METRIC_LABEL: Record<ProgressMetric, string> = {
  volume: "Volume load",
  topSet: "Top set weight",
  reps: "Total reps",
  distance: "Distance",
  time: "Time",
  power: "Power",
};

/** What a bar measures, under the chart title: a sentence on desktop, the unit alone on mobile. */
export function metricDescription(metric: ProgressMetric, units: Units): { long: string; short: string } {
  switch (metric) {
    case "volume":
      return units.weight === "lbs"
        ? { long: "Sum of performed reps × weight, in thousands of pounds", short: "Thousands of pounds" }
        : { long: "Sum of performed reps × weight, in tonnes", short: "Tonnes" };
    case "topSet":
      return { long: `Heaviest performed weight, in ${units.weight}`, short: `Heaviest weight, ${units.weight}` };
    case "reps":
      return { long: "Sum of performed reps", short: "Reps" };
    case "distance":
      return { long: `Sum of performed distance, in ${units.distance}`, short: `Distance, ${units.distance}` };
    case "time":
      return { long: "Sum of performed time", short: "Time" };
    case "power":
      return { long: "Average of the sets with power, in watts", short: "Average watts" };
  }
}

/** An axis tick of the metric chart, with its unit ("12 t"). `value` is in the display unit. */
export function formatTick(value: number, metric: ProgressMetric, units: Units): string {
  switch (metric) {
    case "volume":
      return `${num(value, 2)} ${units.weight === "lbs" ? "k lb" : "t"}`;
    case "topSet":
      return `${num(value, 2)} ${units.weight}`;
    case "reps":
      return num(value, 2);
    case "distance":
      return `${num(value, 2)} ${units.distance}`;
    case "time":
      return formatTime(value);
    case "power":
      return `${num(value, 2)} W`;
  }
}

/** The raw stored value of a metric for a period (kg, m, s, W), or null when it has none. */
export function metricValue(period: Period, metric: ProgressMetric): number | null {
  switch (metric) {
    case "volume":
      return period.volumeKg;
    case "topSet":
      return period.topSet?.weightKg ?? null;
    case "reps":
      return period.totalReps;
    case "distance":
      return period.distanceM;
    case "time":
      return period.timeS;
    case "power":
      return period.powerW;
  }
}

/** The value in the display unit, for plotting. */
export function plotValue(raw: number | null, metric: ProgressMetric, units: Units): number | null {
  if (raw === null) return null;
  switch (metric) {
    case "volume":
      return units.weight === "lbs" ? fromKg(raw, "lbs") / 1000 : raw / 1000;
    case "topSet":
      return fromKg(raw, units.weight);
    case "distance":
      return fromMeters(raw, units.distance);
    default:
      return raw;
  }
}

export function formatMetric(raw: number | null, metric: ProgressMetric, units: Units): string {
  switch (metric) {
    case "volume":
      return formatVolume(raw, units.weight);
    case "topSet":
      return formatLoad(raw, units.weight);
    case "reps":
      return raw === null ? "—" : num(raw, 0);
    case "distance":
      return formatDistance(raw, units.distance);
    case "time":
      return formatTime(raw);
    case "power":
      return formatPower(raw);
  }
}
