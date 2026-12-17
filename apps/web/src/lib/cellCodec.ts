import { type ColumnType, type DistanceUnit, parseTime, formatTime, type WeightUnit } from "@pwr-bldr/shared";
import { formatDistance, formatPower, parseDistance } from "./metricFormat";
import { formatWeight, parseWeight } from "./weightDisplay";

export interface CellUnits {
  weight: WeightUnit;
  distance: DistanceUnit;
}

/**
 * How one kind of value is written and read by a viewer (004 FR-002 to FR-004, FR-006). The stored
 * value is always metric; the codec converts at the edges.
 */
export interface Codec {
  /** The text an input shows for a stored value. */
  input: (value: number, computed: boolean) => string;
  /** The text a viewer reads. */
  display: (value: number, computed: boolean) => string;
  /** Turns typed text into the stored value, or says why it is not valid. */
  read: (text: string) => { value: number } | { error: string };
}

const TIME_MESSAGE = "Enter a time from 0:00 to 999:59.99.";
const POWER_MESSAGE = "Enter a whole number of watts, 0 or more.";

/**
 * The codec for a column or performed value of `type`, or null for the types that show and read
 * their own unit (reps, percentage, RPE, RIR). `step` is the viewer's rounding for weights.
 */
export function codecFor(type: ColumnType, units: CellUnits, step?: number): Codec | null {
  switch (type) {
    case "WEIGHT":
      return {
        input: (kg, computed) => formatWeight(kg, units.weight, computed),
        display: (kg, computed) => formatWeight(kg, units.weight, computed),
        read: (text) => {
          const parsed = parseWeight(text, units.weight, step);
          return "kg" in parsed ? { value: parsed.kg } : parsed;
        },
      };
    case "DISTANCE":
      return {
        input: (m) => formatDistance(m, units.distance),
        display: (m) => formatDistance(m, units.distance),
        read: (text) => {
          const parsed = parseDistance(text, units.distance);
          return "m" in parsed ? { value: parsed.m } : parsed;
        },
      };
    case "TIME":
      return {
        input: (seconds) => formatTime(seconds),
        display: (seconds) => formatTime(seconds),
        read: (text) => {
          const seconds = parseTime(text);
          return seconds === null ? { error: TIME_MESSAGE } : { value: seconds };
        },
      };
    case "POWER":
      return {
        input: (watts) => String(watts),
        display: (watts) => formatPower(watts),
        read: (text) => {
          const input = text.trim();
          const watts = Number(input);
          if (input === "" || !Number.isInteger(watts) || watts < 0) return { error: POWER_MESSAGE };
          return { value: watts };
        },
      };
    default:
      return null;
  }
}
