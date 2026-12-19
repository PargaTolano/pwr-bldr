import * as React from "react";
import { cn } from "@/lib/cn";
import { Icon } from "../Icon";

// Search input with a leading icon; role="searchbox" (FR-012, contracts/ui.md).
export function SearchField({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <div className={cn("relative flex h-8 [@media(pointer:coarse)]:h-11 items-center", className)}>
      <Icon.Search className="pointer-events-none absolute left-2.5 text-text-muted" />
      <input
        type="search"
        role="searchbox"
        className="h-8 [@media(pointer:coarse)]:h-11 w-full rounded-md border border-border-color bg-surface-sunken pr-2.5 pl-8 text-body text-text outline-none placeholder:text-text-muted focus:border-focus focus:ring-2 focus:ring-focus"
        {...props}
      />
    </div>
  );
}
