"use client";

import * as React from "react";
import { cn } from "@/lib/cn";
import { Switch as SwitchPrimitive } from "radix-ui";

// Toggle (design component "Toggle"), role="switch", for Log actual (FR-022): 28×16, radius full,
// padding 2, 12 px knob. On: primary track, knob in the background colour, at the end. Off:
// surface-sunken track with border, muted knob, at the start.
export function ToggleSwitch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="toggle-switch"
      className={cn(
        "group/toggle relative inline-flex h-4 w-7 shrink-0 cursor-pointer items-center justify-start rounded-full border border-border-color bg-surface-sunken p-0.5 outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-50 data-[state=checked]:justify-end data-[state=checked]:border-0 data-[state=checked]:bg-primary [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-x-2 [@media(pointer:coarse)]:after:-inset-y-3.5 [@media(pointer:coarse)]:after:content-['']",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="block size-3 shrink-0 rounded-full bg-text-muted data-[state=checked]:bg-background" />
    </SwitchPrimitive.Root>
  );
}
