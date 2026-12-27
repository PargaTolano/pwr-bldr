import { cn } from "@/lib/cn";
import { Icon } from "../Icon";

/** A given rating as five stars, filled up to the nearest one (design "Rating", node 9032). */
export function Rating({ value, className }: { value: number; className?: string }) {
  return (
    <span data-slot="rating" role="img" aria-label={`${value} of 5 stars`} className={cn("flex shrink-0 items-center gap-0.5", className)}>
      {[1, 2, 3, 4, 5].map((star) => (
        <Icon.Star key={star} className={cn("shrink-0 fill-current", star <= Math.round(value) ? "text-warning" : "text-accent")} />
      ))}
    </span>
  );
}
