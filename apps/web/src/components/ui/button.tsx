import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/cn"
import { Slot } from "radix-ui"

// Button (constitution, Design System; design component "Button"): 32 px high, 12 px side
// padding, 8 px gap, radius 8, Label text. On touch devices the hit area grows to 44 px
// without changing what is seen (contracts/ui.md, accepted difference 7).
const buttonVariants = cva(
  "relative inline-flex h-8 shrink-0 items-center justify-center gap-2 rounded-md px-3 text-label whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-x-0 [@media(pointer:coarse)]:after:-inset-y-1.5 [@media(pointer:coarse)]:after:content-['']",
  {
    variants: {
      variant: {
        primary: "bg-primary text-on-primary hover:bg-primary-hover",
        // The hit area is measured inside the 1 px border, so it grows by 1 px more.
        secondary: "border border-border-color bg-surface-raised text-text hover:bg-accent [@media(pointer:coarse)]:after:-inset-y-[7px]",
        ghost: "bg-transparent text-primary hover:bg-surface-raised",
        danger: "bg-danger-subtle text-danger hover:bg-danger/25",
      },
    },
    defaultVariants: {
      variant: "primary",
    },
  }
)

function Button({
  className,
  variant = "primary",
  asChild = false,
  type,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof buttonVariants> & {
    asChild?: boolean
  }) {
  const Comp = asChild ? Slot.Root : "button"

  return (
    <Comp
      data-slot="button"
      data-variant={variant}
      type={asChild ? type : (type ?? "button")}
      className={cn(buttonVariants({ variant, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
