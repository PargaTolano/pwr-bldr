import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";
import { Slot } from "radix-ui";

// Icon button (constitution, Design System; design component "Icon button"): 28 px square,
// radius 4, muted 16 px icon. Danger only changes the hover. Every card delete, close,
// remove and "more" control uses it. It always needs an accessible name (aria-label).
const iconButtonVariants = cva(
  "relative inline-flex size-7 shrink-0 items-center justify-center rounded-sm text-text-muted transition-colors outline-none focus-visible:ring-2 focus-visible:ring-focus disabled:pointer-events-none disabled:opacity-50 [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4 [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-2 [@media(pointer:coarse)]:after:content-['']",
  {
    variants: {
      tone: {
        default: "hover:bg-surface-raised hover:text-text",
        danger: "hover:bg-danger-subtle hover:text-danger",
      },
    },
    defaultVariants: { tone: "default" },
  },
);

function IconButton({
  className,
  tone = "default",
  asChild = false,
  type,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof iconButtonVariants> & { asChild?: boolean; "aria-label": string }) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp
      data-slot="icon-button"
      data-tone={tone}
      type={asChild ? type : (type ?? "button")}
      className={cn(iconButtonVariants({ tone, className }))}
      {...props}
    />
  );
}

export { IconButton, iconButtonVariants };
