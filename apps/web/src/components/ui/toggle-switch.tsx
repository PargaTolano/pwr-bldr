"use client";

import * as React from "react";
import { cn } from "@/lib/cn";
import { Switch as SwitchPrimitive } from "radix-ui";

// Switch (role="switch") for Log actual toggles (FR-022).
export function ToggleSwitch({ className, ...props }: React.ComponentProps<typeof SwitchPrimitive.Root>) {
  return (
    <SwitchPrimitive.Root
      data-slot="toggle-switch"
      className={cn(
        "relative inline-flex h-4 w-7 shrink-0 cursor-pointer items-center rounded-full border border-border-color bg-surface-sunken outline-none focus-visible:ring-2 focus-visible:ring-focus data-[state=checked]:bg-primary disabled:opacity-50 [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-x-2 [@media(pointer:coarse)]:after:-inset-y-3.5 [@media(pointer:coarse)]:after:content-['']",
        className,
      )}
      {...props}
    >
      <SwitchPrimitive.Thumb className="block size-3 translate-x-0.5 rounded-full bg-text-muted transition-transform data-[state=checked]:translate-x-3.5 data-[state=checked]:bg-on-primary" />
    </SwitchPrimitive.Root>
  );
}
