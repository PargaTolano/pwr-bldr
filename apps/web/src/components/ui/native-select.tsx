import * as React from "react"
import { cn } from "@/lib/cn"
import { Icon } from "../Icon"

function NativeSelect({
  className,
  size = "default",
  ...props
}: Omit<React.ComponentProps<"select">, "size"> & { size?: "sm" | "default" }) {
  return (
    <div
      className="group/native-select relative w-fit has-[select:disabled]:opacity-50"
      data-slot="native-select-wrapper"
    >
      <select
        data-slot="native-select"
        data-size={size}
        className={cn(
          "h-8 [@media(pointer:coarse)]:h-11 w-full min-w-0 appearance-none rounded-md border border-border-color bg-surface-sunken px-2.5 pr-8 text-body text-text outline-none disabled:pointer-events-none disabled:cursor-not-allowed",
          "focus-visible:border-focus focus-visible:ring-2 focus-visible:ring-focus",
          "aria-invalid:border-danger",
          className
        )}
        {...props}
      />
      <Icon.ChevronDown
        className="pointer-events-none absolute top-1/2 right-3.5 size-4 -translate-y-1/2 text-text-muted select-none"
        aria-hidden="true"
        data-slot="native-select-icon"
      />
    </div>
  )
}

function NativeSelectOption({
  className,
  ...props
}: React.ComponentProps<"option">) {
  return (
    <option
      data-slot="native-select-option"
      className={cn("bg-surface-raised text-text", className)}
      {...props}
    />
  )
}

function NativeSelectOptGroup({
  className,
  ...props
}: React.ComponentProps<"optgroup">) {
  return (
    <optgroup
      data-slot="native-select-optgroup"
      className={cn("bg-surface-raised text-text", className)}
      {...props}
    />
  )
}

export { NativeSelect, NativeSelectOptGroup, NativeSelectOption }
