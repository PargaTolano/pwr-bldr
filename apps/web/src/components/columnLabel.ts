import { type Column, type UnitSystem, weightUnit } from "@pwr-bldr/shared";

/** Weight columns show the program's unit. */
export const columnLabel = (column: Column, unitSystem: UnitSystem) =>
  column.type === "WEIGHT" ? `${column.name} (${weightUnit(unitSystem)})` : column.name;
