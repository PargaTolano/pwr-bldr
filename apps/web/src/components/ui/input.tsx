import * as React from "react"
import { cn } from "@/lib/cn"

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "h-8 [@media(pointer:coarse)]:h-11 w-full min-w-0 rounded-md border border-border-color bg-surface-sunken px-2.5 text-body text-text outline-none transition-colors placeholder:text-text-muted selection:bg-primary selection:text-on-primary disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50",
        "focus-visible:border-focus focus-visible:ring-2 focus-visible:ring-focus",
        "aria-invalid:border-danger aria-invalid:bg-danger-subtle",
        className
      )}
      {...props}
    />
  )
}

export { Input }
