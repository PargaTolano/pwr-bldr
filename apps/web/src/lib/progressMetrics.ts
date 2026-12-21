import { type DistanceUnit, fromKg, fromMeters, type Period, type ProgressMetric, type WeightUnit } from "@pwr-bldr/shared";
import { formatDistance, formatPower, formatTime, formatVolume, formatWeight, num } from "./progressFormat";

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
      return formatWeight(raw, units.weight);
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
