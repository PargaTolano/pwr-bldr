import type { Visibility } from "@pwr-bldr/shared";
import { Icon } from "../Icon";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";

const CHOICES = [
  { value: "PRIVATE", label: "Private", icon: Icon.Lock, hint: "Only you and people you share it with can open it. Only you can copy it." },
  { value: "PUBLIC", label: "Public", icon: Icon.Globe, hint: "Anyone can view, rate and copy it." },
] as const;

/**
 * The owner's choice of who can see the program, applied with "Save changes" (design "Visibility
 * select" and "Visibility menu", nodes 16200 to 16246). A coached copy cannot become public while
 * its coaching is active.
 */
export function VisibilitySelect({
  value,
  coached,
  onChange,
}: {
  value: Visibility;
  coached: boolean;
  onChange: (visibility: Visibility) => void;
}) {
  const chosen = CHOICES.find((choice) => choice.value === value)!;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        data-slot="visibility-select"
        className="inline-flex h-7 w-fit shrink-0 cursor-pointer items-center gap-2 rounded-md border border-border-color bg-surface pr-2 pl-3 outline-none focus-visible:ring-2 focus-visible:ring-focus data-[state=open]:border-primary [@media(pointer:coarse)]:h-11"
      >
        <span className="text-body-sm text-text-muted">Visibility</span>{" "}
        <chosen.icon className="text-text" />
        <span className="text-label text-text">{chosen.label}</span>
        <Icon.ChevronDown className="text-text" />
      </DropdownMenuTrigger>
      <DropdownMenuContent data-slot="visibility-menu" align="start" className="w-80 max-w-[calc(100vw-2rem)]">
        <DropdownMenuLabel className="flex h-6 items-center py-0">Program visibility</DropdownMenuLabel>
        <DropdownMenuRadioGroup value={value} onValueChange={(next) => onChange(next as Visibility)}>
          {CHOICES.map((choice) => {
            const blocked = coached && choice.value === "PUBLIC";
            return (
              <DropdownMenuRadioItem
                key={choice.value}
                value={choice.value}
                disabled={blocked}
                className="h-auto items-start p-2 data-[disabled]:opacity-50"
              >
                <choice.icon />
                <span className="flex min-w-0 flex-1 flex-col gap-1">
                  <span className="text-body">{choice.label}</span>
                  <span className="text-body-sm text-text-muted">
                    {blocked ? "End coaching to make it public." : choice.hint}
                  </span>
                </span>
              </DropdownMenuRadioItem>
            );
          })}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
