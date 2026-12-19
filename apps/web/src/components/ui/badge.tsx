import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import type { SetStatus } from "@pwr-bldr/shared";
import { cn } from "@/lib/cn";
import { Icon } from "../Icon";

// Pills (constitution, Design System; design components "Status badge" and the day-type pill):
// 20 px high, radius full, Caption text. Status pills pad 2/6 with a 4 px gap and an icon or dot
// beside the word, so status never relies on colour alone. Tags and the day-type pill pad 2/8.
const badgeVariants = cva(
  "inline-flex h-5 shrink-0 items-center gap-1 rounded-full py-0.5 text-caption whitespace-nowrap [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
  {
    variants: {
      tone: {
        success: "bg-success-subtle px-1.5 text-success",
        warning: "bg-warning-subtle px-1.5 text-warning",
        danger: "bg-danger-subtle px-1.5 text-danger",
        neutral: "bg-surface-raised px-1.5 text-text-muted",
        /** Neutral tag: equipment, muscles, "Custom". */
        tag: "bg-surface-raised px-2 text-text-muted",
        /** Day-type pill: "Training day" / "Rest day". */
        accent: "bg-accent px-2 text-text",
      },
    },
    defaultVariants: { tone: "tag" },
  },
);

// CSS adds Caption's letter-spacing after the last letter too; the design file does not. Each run
// of text in a pill is wrapped in a span whose right margin cancels that trailing space, so a
// hugging pill is as wide as drawn (accepted difference 8 covers the rest).
function trimTrailingSpacing(children: React.ReactNode): React.ReactNode {
  const out: React.ReactNode[] = [];
  let run: (string | number)[] = [];
  const flush = () => {
    if (run.length === 0) return;
    const text = run.join("");
    out.push(
      text.trim() === "" ? text : (
        <span key={`text-${out.length}`} className="-mr-[0.04em]">
          {text}
        </span>
      ),
    );
    run = [];
  };
  for (const child of React.Children.toArray(children)) {
    if (typeof child === "string" || typeof child === "number") run.push(child);
    else {
      flush();
      out.push(child);
    }
  }
  flush();
  return out;
}

function Badge({ className, tone, children, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return (
    <span data-slot="badge" data-tone={tone ?? "tag"} className={cn(badgeVariants({ tone }), className)} {...props}>
      {trimTrailingSpacing(children)}
    </span>
  );
}

type PillStatus = SetStatus | "MISSED";

const STATUS: Record<PillStatus, { tone: "success" | "warning" | "danger" | "neutral"; label: string; mark: React.ReactNode }> = {
  COMPLETED: { tone: "success", label: "Completed", mark: <Icon.Check /> },
  PENDING: { tone: "neutral", label: "Pending", mark: <span aria-hidden="true" className="size-1.5 rounded-full bg-text-muted" /> },
  MISSED: { tone: "danger", label: "Missed", mark: <Icon.X /> },
  ATTEMPTED: { tone: "warning", label: "Attempted", mark: <Icon.Minus /> },
};

/** Set status pill: icon (or dot) plus word. */
function StatusBadge({
  status,
  className,
  children,
  ...props
}: React.ComponentProps<"span"> & { status: PillStatus }) {
  const s = STATUS[status];
  return (
    <Badge tone={s.tone} data-status={status} className={className} {...props}>
      {s.mark}
      {s.label}
      {children}
    </Badge>
  );
}

export { Badge, StatusBadge, badgeVariants };
