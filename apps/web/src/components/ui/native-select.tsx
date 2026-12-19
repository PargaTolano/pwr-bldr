import * as React from "react"
import { cn } from "@/lib/cn"
import { Icon } from "../Icon"

// Select field control (constitution, Design System; design component "Select field"): 36 px
// high, padding 0/10/0/12, 8 px gap, radius 8, surface-sunken with border, Body text in the muted
// colour and a muted chevron. Open (focused): 1 px primary border. The native select fills the
// box so the whole control opens the list.
function NativeSelect({ className, ...props }: React.ComponentProps<"select">) {
  return (
    <div
      data-slot="native-select"
      className={cn(
        "relative flex h-9 w-fit [@media(pointer:coarse)]:h-11 min-w-0 items-center gap-2 rounded-md border border-border-color bg-surface-sunken pr-2.5 pl-3 text-body text-text-muted has-[select:focus]:border-primary has-[select:disabled]:opacity-50 has-[select[aria-invalid=true]]:border-danger",
        className
      )}
    >
      <select
        data-slot="native-select-control"
        className="h-full min-w-0 flex-1 cursor-pointer [@media(pointer:coarse)]:h-11 appearance-none bg-transparent text-body text-text-muted outline-none disabled:cursor-not-allowed"
        {...props}
      />
      <Icon.ChevronDown className="pointer-events-none shrink-0 text-text-muted" data-slot="native-select-icon" />
    </div>
  )
}

function NativeSelectOption({ className, ...props }: React.ComponentProps<"option">) {
  return <option data-slot="native-select-option" className={cn("bg-surface-raised text-text", className)} {...props} />
}

function NativeSelectOptGroup({ className, ...props }: React.ComponentProps<"optgroup">) {
  return <optgroup data-slot="native-select-optgroup" className={cn("bg-surface-raised text-text", className)} {...props} />
}

export { NativeSelect, NativeSelectOptGroup, NativeSelectOption }
