import { DISTANCE_UNITS, type DistanceUnit, type UnitSystem, WEIGHT_UNITS, type WeightUnit } from "@pwr-bldr/shared";
import { useDisplayPreferences, useUnits } from "../lib/displayPreferences";
import { NativeSelect } from "./ui/native-select";

/**
 * The viewer's weight and distance units (004 FR-007). Anyone who can open the program may change
 * them, in either mode; nothing in the program changes (FR-008).
 */
export function UnitSelectors({ unitSystem }: { unitSystem: UnitSystem }) {
  const units = useUnits(unitSystem);
  const { setWeightUnit, setDistanceUnit } = useDisplayPreferences();
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
      <span>Weight</span>
      <NativeSelect
        size="sm"
        aria-label="Weight unit"
        value={units.weight}
        onChange={(e) => setWeightUnit(e.target.value as WeightUnit)}
      >
        {WEIGHT_UNITS.map((unit) => (
          <option key={unit} value={unit}>
            {unit}
          </option>
        ))}
      </NativeSelect>
      <span>Distance</span>
      <NativeSelect
        size="sm"
        aria-label="Distance unit"
        value={units.distance}
        onChange={(e) => setDistanceUnit(e.target.value as DistanceUnit)}
      >
        {DISTANCE_UNITS.map((unit) => (
          <option key={unit} value={unit}>
            {unit}
          </option>
        ))}
      </NativeSelect>
    </div>
  );
}
