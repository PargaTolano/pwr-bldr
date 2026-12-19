import * as React from "react"
import { cn } from "@/lib/cn"

// Text field control (constitution, Design System; design component "Text field"): 36 px high,
// padding 0/12, radius 8, surface-sunken with border, Body text. Values are drawn in the muted
// text colour. Focus: 2 px primary border. 44 px high on touch screens (FR-007).
function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-9 w-full min-w-0 rounded-md border [@media(pointer:coarse)]:h-11 border-border-color bg-surface-sunken px-3 text-body text-text-muted caret-primary outline-none placeholder:text-text-muted selection:bg-primary selection:text-on-primary disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        "focus:border-2 focus:border-primary",
        "aria-invalid:border-danger aria-invalid:bg-danger-subtle",
        className
      )}
      {...props}
    />
  )
}

export { Input }
