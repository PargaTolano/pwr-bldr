import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/cn";

// Pill used for set status, progress, roles and rounding (FR-029, data-model §3).
const badgeVariants = cva(
  "inline-flex h-5 items-center gap-1 rounded-full px-1.5 text-caption whitespace-nowrap",
  {
    variants: {
      tone: {
        success: "bg-success-subtle text-success",
        warning: "bg-warning-subtle text-warning",
        neutral: "bg-surface-raised text-text-muted",
        danger: "bg-danger-subtle text-danger",
      },
    },
    defaultVariants: { tone: "neutral" },
  },
);

function Badge({
  className,
  tone,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ tone }), className)} {...props} />;
}

export { Badge, badgeVariants };
