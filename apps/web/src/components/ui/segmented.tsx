"use client";

import { Tabs as TabsPrimitive } from "radix-ui";
import { TabsList, TabsTrigger } from "./tabs";

// Segmented filter: tabs with a count per item (FR-012; design "Filter"). The count is Caption,
// primary on the selected segment.
export function Segmented({
  value,
  onValueChange,
  items,
  label,
  className,
}: {
  value: string;
  onValueChange: (value: string) => void;
  items: { value: string; label: string; count?: number }[];
  label: string;
  className?: string;
}) {
  return (
    <TabsPrimitive.Root value={value} onValueChange={onValueChange}>
      <TabsList aria-label={label} data-slot="filter" className={className}>
        {items.map((item) => (
          <TabsTrigger key={item.value} value={item.value}>
            {item.label}
            {item.count !== undefined && (
              <span className="text-caption tabular-nums text-text-muted group-data-[state=active]/tab:text-primary">
                {item.count}
              </span>
            )}
          </TabsTrigger>
        ))}
      </TabsList>
    </TabsPrimitive.Root>
  );
}
