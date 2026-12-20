"use client"

import * as React from "react"
import { cn } from "@/lib/cn"
import { Tabs as TabsPrimitive } from "radix-ui"

// Tabs and the segmented filter (design "Filter" in Program list): container surface-sunken with
// border, radius 8, padding 4, 2 px gap; segments 28 px, padding 6/12, 6 px gap, radius 4, Label
// text, muted; the selected segment is surface-raised with text colour.

function TabsList({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.List>) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn(
        "inline-flex w-fit items-center gap-0.5 rounded-md border border-border-color bg-surface-sunken p-1 text-text-muted",
        className
      )}
      {...props}
    />
  )
}

function TabsTrigger({
  className,
  ...props
}: React.ComponentProps<typeof TabsPrimitive.Trigger>) {
  return (
    <TabsPrimitive.Trigger
      data-slot="tabs-trigger"
      className={cn(
        "group/tab relative inline-flex h-7 items-center justify-center gap-1.5 rounded-sm px-3 py-1.5 text-label whitespace-nowrap text-text-muted outline-none transition-colors focus-visible:ring-2 focus-visible:ring-focus disabled:pointer-events-none disabled:opacity-50 data-[state=active]:bg-surface-raised data-[state=active]:text-text [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-y-2 [@media(pointer:coarse)]:after:inset-x-0 [@media(pointer:coarse)]:after:content-['']",
        className
      )}
      {...props}
    />
  )
}

export { TabsList, TabsTrigger, }
