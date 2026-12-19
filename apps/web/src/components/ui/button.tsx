import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/cn"
import { Slot } from "radix-ui"

// Design: primary / secondary / ghost / danger (programs-ux-list-detail, Buttons).
// Legacy variant names are kept so existing callers compile: default→primary, outline→secondary, destructive→danger.
const buttonVariants = cva(
  "relative inline-flex shrink-0 items-center justify-center gap-2 rounded-md text-label whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-2.5 [@media(pointer:coarse)]:after:content-['']",
  {
    variants: {
      variant: {
        default: "bg-primary text-on-primary hover:bg-primary-hover",
        primary: "bg-primary text-on-primary hover:bg-primary-hover",
        destructive: "bg-danger-subtle text-danger hover:bg-danger/25",
        danger: "bg-danger-subtle text-danger hover:bg-danger/25",
        outline: "border border-border-color bg-surface-raised text-text hover:bg-surface",
        secondary: "border border-border-color bg-surface-raised text-text hover:bg-surface",
        ghost: "bg-transparent text-text hover:bg-surface-raised",
        link: "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-8 gap-2 rounded-md px-3",
        md: "h-8 gap-2 rounded-md px-3",
        xs: "h-6 gap-1 rounded-sm px-2 text-body-sm [&_svg:not([class*='size-'])]:size-3",
        sm: "h-7 gap-1.5 rounded-md px-2.5",
        lg: "h-10 rounded-md px-6",
        icon: "size-7 rounded-sm",
        "icon-xs": "size-6 rounded-sm [&_svg:not([class*='size-'])]:size-3",
        "icon-sm": "size-7 rounded-sm",
        "icon-lg": "size-9 rounded-md",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  }
)

function Button({
  className,
  variant = "default",
  size = "default",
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
      data-size={size}
      type={asChild ? type : (type ?? "button")}
      className={cn(buttonVariants({ variant, size, className }))}
      {...props}
    />
  )
}

export { Button, buttonVariants }
