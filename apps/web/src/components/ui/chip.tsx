import * as React from "react";
import { cn } from "@/lib/cn";
import { Icon } from "../Icon";

// Chip (design component "Chip"): a toggle for multi-select filters such as muscles. 28 px high,
// radius full, padding 0/12, Body small, surface-sunken with border, muted text. Selected:
// success-subtle fill, primary border and text, a leading check and 8 px left padding.
export function Chip({
  selected,
  className,
  children,
  ...props
}: Omit<React.ComponentProps<"button">, "aria-pressed"> & { selected: boolean }) {
  return (
    <button
      type="button"
      data-slot="chip"
      aria-pressed={selected}
      className={cn(
        "relative inline-flex h-7 shrink-0 items-center gap-1 rounded-full border border-border-color bg-surface-sunken px-3 text-body-sm whitespace-nowrap text-text-muted outline-none focus-visible:ring-2 focus-visible:ring-focus aria-pressed:border-primary aria-pressed:bg-success-subtle aria-pressed:pl-2 aria-pressed:text-primary [&_svg]:shrink-0 [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-y-2 [@media(pointer:coarse)]:after:inset-x-0 [@media(pointer:coarse)]:after:content-['']",
        className,
      )}
      {...props}
    >
      {selected && <Icon.Check />}
      {children}
    </button>
  );
}
