import type { Column, DistanceUnit, WeightUnit } from "@pwr-bldr/shared";

/** The units a viewer sees, for column headings (004 FR-007). */
export interface ViewUnits {
  weight: WeightUnit;
  distance: DistanceUnit;
}

/** Weight and distance columns show the viewer's unit; time and power show their fixed unit. */
export const columnLabel = (column: Column, units: ViewUnits) => {
  switch (column.type) {
    case "WEIGHT":
      return `${column.name} (${units.weight})`;
    case "DISTANCE":
      return `${column.name} (${units.distance})`;
    case "TIME":
      return `${column.name} (m:ss)`;
    case "POWER":
      return `${column.name} (W)`;
    default:
      return column.name;
  }
};
