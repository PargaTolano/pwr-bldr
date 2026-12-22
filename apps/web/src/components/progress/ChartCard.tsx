import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

/** A legend item: an 8 px dot, or two dashes for a dashed line, and a label (design "Legend"). */
export function Legend({ items, className }: { items: { label: string; className: string; dashed?: boolean }[]; className?: string }) {
  return (
    <ul aria-label="Legend" className={cn("flex shrink-0 items-center gap-4 text-body-sm text-text-muted", className)}>
      {items.map((item) => (
        <li key={item.label} className="flex items-center gap-2">
          {item.dashed ? (
            <span aria-hidden className="flex gap-0.5">
              <span className={cn("h-0.5 w-[5px]", item.className)} />
              <span className={cn("h-0.5 w-[5px]", item.className)} />
            </span>
          ) : (
            <span aria-hidden className={cn("size-2 rounded-full", item.className)} />
          )}
          {item.label}
        </li>
      ))}
    </ul>
  );
}

/**
 * The frame around a chart (design "Chart"): surface, border, radius 12, padding 24 (16 below
 * 768 px), gap 16. The header holds the title (Heading 3) over a Body small subtitle, then the
 * legend or a control; below 768 px it stacks with gap 8.
 */
export function ChartCard({
  slot,
  title,
  subtitle,
  legend,
  action,
  children,
  className,
}: {
  slot: string;
  title: string;
  subtitle: ReactNode;
  legend?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      data-slot={slot}
      aria-label={title}
      className={cn("flex min-w-0 flex-col gap-4 rounded-lg border border-border-color bg-surface p-4 md:p-6", className)}
    >
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between md:gap-4">
        <div className="flex min-w-0 flex-col gap-1">
          <h2 className="text-h3 text-text">{title}</h2>
          <p className="text-body-sm text-text-muted">{subtitle}</p>
        </div>
        {legend}
        {action}
      </div>
      {children}
    </section>
  );
}
