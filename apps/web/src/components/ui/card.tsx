import * as React from "react"
import { cva, type VariantProps } from "class-variance-authority"
import { cn } from "@/lib/cn"

// Cards of the program hierarchy (constitution, Design System; design frame "Program editor"):
// week = surface-sunken, border, radius 12; day and exercise = surface, border, radius 8;
// panel (1RM, tables) = surface, border, radius 12, padding 16; form (sign in, sign up) =
// surface, border, radius 12, padding 24, gap 16. Each carries its `data-slot`.
const cardVariants = cva("flex min-w-0 flex-col border border-border-color text-text", {
  variants: {
    kind: {
      week: "rounded-lg bg-surface-sunken",
      day: "rounded-md bg-surface",
      exercise: "rounded-md bg-surface",
      panel: "gap-3 rounded-lg bg-surface p-4",
      form: "gap-4 rounded-lg bg-surface p-6",
    },
  },
})

const SLOT = { week: "week-card", day: "day-card", exercise: "exercise-card", panel: "panel", form: "form-card" } as const

function Card({
  className,
  kind,
  ...props
}: React.ComponentProps<"div"> & Required<Pick<VariantProps<typeof cardVariants>, "kind">>) {
  return <div data-slot={SLOT[kind!]} className={cn(cardVariants({ kind }), className)} {...props} />
}

export { Card, cardVariants }
