import type { HubSort } from "@pwr-bldr/shared";
import { RadioGroup } from "radix-ui";
import { cn } from "@/lib/cn";

const ORDERS: [HubSort, string, string, string][] = [
  ["popularity", "Popularity", "↓", "highest first"],
  ["stars", "Stars", "↓", "highest first"],
  ["name", "Name", "A–Z", "A to Z"],
];

/** The Hub's order (design "Sort control", node 17208): one choice, which shows its direction. */
export function SortControl({
  value,
  onValueChange,
  className,
}: {
  value: HubSort;
  onValueChange: (value: HubSort) => void;
  className?: string;
}) {
  return (
    <RadioGroup.Root
      aria-label="Sort by"
      data-slot="sort-control"
      orientation="horizontal"
      className={cn("flex shrink-0 gap-0.5 self-start rounded-md border border-border-color bg-surface-sunken p-1", className)}
      value={value}
      onValueChange={(next) => onValueChange(next as HubSort)}
    >
      {ORDERS.map(([option, label, mark, spoken]) => (
        <RadioGroup.Item
          key={option}
          value={option}
          aria-label={`${label}, ${spoken}`}
          className="relative flex h-7 cursor-pointer items-center gap-1.5 rounded-sm px-3 text-label text-text-muted outline-none hover:text-text focus-visible:ring-2 focus-visible:ring-focus data-[state=checked]:bg-surface-raised data-[state=checked]:text-text [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:inset-x-0 [@media(pointer:coarse)]:after:-inset-y-2"
        >
          {label}
          {value === option && (
            <span aria-hidden="true" className="text-caption text-primary">
              {mark}
            </span>
          )}
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
