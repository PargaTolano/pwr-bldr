import { DISTANCE_UNITS, type DistanceUnit, type UnitSystem, WEIGHT_UNITS, type WeightUnit } from "@pwr-bldr/shared";
import { useDisplayPreferences, useUnits } from "../lib/displayPreferences";
import { SelectPill } from "./ui/select-pill";

const options = (units: readonly string[]) => units.map((unit) => ({ value: unit, label: unit }));

/**
 * The viewer's weight and distance units (004 FR-007). Anyone who can open the program may change
 * them, in either mode; nothing in the program changes (FR-008). Each is one pill with its label
 * inside ("Weight kg ⌄"), gap 8 (design "Units").
 */
export function UnitSelectors({ unitSystem }: { unitSystem: UnitSystem }) {
  const units = useUnits(unitSystem);
  const { setWeightUnit, setDistanceUnit } = useDisplayPreferences();
  return (
    <div data-slot="units" className="flex flex-wrap items-center gap-2">
      <SelectPill
        label="Weight"
        aria-label="Weight unit"
        options={options(WEIGHT_UNITS)}
        value={units.weight}
        onChange={(e) => setWeightUnit(e.target.value as WeightUnit)}
      />
      <SelectPill
        label="Distance"
        aria-label="Distance unit"
        options={options(DISTANCE_UNITS)}
        value={units.distance}
        onChange={(e) => setDistanceUnit(e.target.value as DistanceUnit)}
      />
    </div>
  );
}
