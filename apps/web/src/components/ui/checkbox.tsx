"use client"

import * as React from "react"
import { cn } from "@/lib/cn"
import { Icon } from "../Icon"
import { Checkbox as CheckboxPrimitive } from "radix-ui"

// Checkbox (design component "Checkbox"): 16 px, radius 4. Checked: primary fill with an
// on-primary check. Unchecked: 1.5 px muted border, no fill.

function Checkbox({
  className,
  ...props
}: React.ComponentProps<typeof CheckboxPrimitive.Root>) {
  return (
    <CheckboxPrimitive.Root
      data-slot="checkbox"
      className={cn(
        "peer relative grid size-4 shrink-0 place-content-center rounded-sm bg-transparent shadow-[inset_0_0_0_1.5px_var(--text-muted)] text-on-primary outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:shadow-[inset_0_0_0_1.5px_var(--danger)] data-[state=checked]:bg-primary data-[state=checked]:shadow-none [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-3.5 [@media(pointer:coarse)]:after:content-['']",
        className
      )}
      {...props}
    >
      <CheckboxPrimitive.Indicator
        data-slot="checkbox-indicator"
        className="grid place-content-center text-current transition-none"
      >
        <Icon.Check />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  )
}

export { Checkbox }
