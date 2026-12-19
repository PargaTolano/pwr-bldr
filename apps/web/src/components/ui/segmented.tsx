"use client";

import * as React from "react";
import { cn } from "@/lib/cn";
import { Tabs as TabsPrimitive } from "radix-ui";

// Segmented filter control: tabs with a count per item (FR-012).
export function Segmented({
  value,
  onValueChange,
  items,
  label,
}: {
  value: string;
  onValueChange: (value: string) => void;
  items: { value: string; label: string; count: number }[];
  label: string;
}) {
  return (
    <TabsPrimitive.Root value={value} onValueChange={onValueChange}>
      <TabsPrimitive.List
        aria-label={label}
        className="inline-flex h-8 [@media(pointer:coarse)]:h-auto items-center gap-0.5 rounded-md border border-border-color bg-surface-sunken p-0.5"
      >
        {items.map((item) => (
          <TabsPrimitive.Trigger
            key={item.value}
            value={item.value}
            className="inline-flex h-7 [@media(pointer:coarse)]:h-11 items-center gap-1.5 rounded-sm px-2.5 text-label whitespace-nowrap text-text-muted outline-none focus-visible:ring-2 focus-visible:ring-focus data-[state=active]:bg-surface-raised data-[state=active]:text-text"
          >
            {item.label}
            <span className={cn("text-caption tabular-nums text-text-muted")}>{item.count}</span>
          </TabsPrimitive.Trigger>
        ))}
      </TabsPrimitive.List>
    </TabsPrimitive.Root>
  );
}
