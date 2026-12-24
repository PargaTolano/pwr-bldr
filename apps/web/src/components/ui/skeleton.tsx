import type { ComponentProps } from "react";
import { cn } from "../../lib/cn";

/** A block in the place of content that is still loading. Hidden from screen readers. */
export function Skeleton({ className }: { className?: string }) {
  return (
    <div
      data-slot="skeleton"
      aria-hidden="true"
      className={cn("animate-pulse rounded-lg bg-surface-raised motion-reduce:animate-none", className)}
    />
  );
}

/** A loading screen or part of one: busy, with one word for screen readers. */
export function SkeletonRegion({ children, ...props }: ComponentProps<"div">) {
  return (
    <div aria-busy="true" {...props}>
      <span className="sr-only">Loading</span>
      {children}
    </div>
  );
}
