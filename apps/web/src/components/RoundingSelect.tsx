import { ROUNDING_STEPS, type RoundingStep, type WeightUnit } from "@pwr-bldr/shared";
import { useDisplayPreferences } from "../lib/displayPreferences";
import { NativeSelect } from "./ui/native-select";

/**
 * The viewer's weight rounding for one block (004 FR-026). It changes only the weights this viewer
 * sees and types; other viewers are not affected (FR-027).
 */
export function RoundingSelect({ blockId, unit }: { blockId: string; unit: WeightUnit }) {
  const { prefs, setRounding } = useDisplayPreferences();
  const step = prefs.rounding[blockId];
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <NativeSelect
        size="sm"
        aria-label="Weight rounding"
        value={step === undefined ? "none" : String(step)}
        onChange={(e) => {
          const chosen = ROUNDING_STEPS.find((value) => String(value) === e.target.value);
          setRounding(blockId, (chosen as RoundingStep | undefined) ?? null);
        }}
      >
        <option value="none">None</option>
        {ROUNDING_STEPS.map((value) => (
          <option key={value} value={String(value)}>
            {value}
          </option>
        ))}
      </NativeSelect>
      <span className="text-muted-foreground">Weight rounding</span>
      {step !== undefined && (
        <span className="text-muted-foreground">{`Rounded to ${step} ${unit}`}</span>
      )}
    </div>
  );
}
