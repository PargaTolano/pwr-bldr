import { ROUNDING_STEPS, type RoundingStep, type WeightUnit } from "@pwr-bldr/shared";
import { useDisplayPreferences } from "../lib/displayPreferences";
import { Badge } from "./ui/badge";
import { DropdownMenu, DropdownMenuContent, DropdownMenuRadioGroup, DropdownMenuRadioItem, DropdownMenuTrigger } from "./ui/dropdown-menu";

/**
 * The viewer's weight rounding for one block (004 FR-026), shown as the drawn rounding pill
 * ("Rounding: {value}", neutral tag) that opens the shared menu (FR-020). It changes only the
 * weights this viewer sees and types; other viewers are not affected (FR-027).
 */
export function RoundingSelect({ blockId, unit }: { blockId: string; unit: WeightUnit }) {
  const { prefs, setRounding } = useDisplayPreferences();
  const step = prefs.rounding[blockId];
  const label = step === undefined ? "none" : `${step} ${unit}`;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label={`Rounding: ${label}`}
          className="relative inline-flex shrink-0 rounded-full outline-none [&:hover_[data-slot=badge]]:bg-accent focus-visible:ring-2 focus-visible:ring-focus [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-y-3 [@media(pointer:coarse)]:after:inset-x-0 [@media(pointer:coarse)]:after:content-['']"
        >
          <Badge tone="tag">{`Rounding: ${label}`}</Badge>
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
