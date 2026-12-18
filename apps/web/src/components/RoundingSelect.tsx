import { ROUNDING_STEPS, type RoundingStep, type WeightUnit } from "@pwr-bldr/shared";
import { useDisplayPreferences } from "../lib/displayPreferences";
import { Badge } from "./ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "./ui/dropdown-menu";
import { Icon } from "./Icon";

/**
 * The viewer's weight rounding for one block (004 FR-026), shown as a pill (FR-020). It changes only the
 * weights this viewer sees and types; other viewers are not affected (FR-027).
 */
export function RoundingSelect({ blockId, unit }: { blockId: string; unit: WeightUnit }) {
  const { prefs, setRounding } = useDisplayPreferences();
  const step = prefs.rounding[blockId];
  const label = step === undefined ? "none" : `${step} ${unit}`;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button type="button" aria-label={`Rounding: ${label}`} className="inline-flex rounded-full outline-none focus-visible:ring-1 focus-visible:ring-focus [@media(pointer:coarse)]:min-h-11">
          <Badge tone="neutral" className="h-6 px-2">
            Rounding: {label}
            <Icon.ChevronDown size={12} />
          </Badge>
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="start">
        <DropdownMenuRadioGroup
          value={step === undefined ? "none" : String(step)}
          onValueChange={(value) => {
            const chosen = ROUNDING_STEPS.find((candidate) => String(candidate) === value);
            setRounding(blockId, (chosen as RoundingStep | undefined) ?? null);
          }}
        >
          <DropdownMenuRadioItem value="none">None</DropdownMenuRadioItem>
          {ROUNDING_STEPS.map((value) => (
            <DropdownMenuRadioItem key={value} value={String(value)}>
              {value}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
