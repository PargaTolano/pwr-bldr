import * as React from "react"
import { cn } from "@/lib/cn"

// Multi-line field (design "Notes field" textarea): surface-sunken with border, radius 8,
// padding 8/12, Body text; focus 2 px primary border.
function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex field-sizing-content min-h-14 w-full rounded-md border border-border-color bg-surface-sunken px-3 py-2 text-body text-text outline-none placeholder:text-text-muted focus:border-2 focus:border-primary disabled:cursor-not-allowed disabled:opacity-50 aria-invalid:border-danger aria-invalid:bg-danger-subtle",
        className
      )}
      {...props}
    />
  )
}

export { Textarea }
