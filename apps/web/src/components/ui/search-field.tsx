import * as React from "react";
import { cn } from "@/lib/cn";
import { Icon } from "../Icon";

// Search field (constitution, Design System; design component "Search field"): 40 px high,
// padding 0/12, 8 px gap, radius 8, surface-sunken with border, muted search icon. Focus: 2 px
// primary border and a primary icon. The input is a searchbox (FR-012, contracts/ui.md).
export function SearchField({ className, ...props }: React.ComponentProps<"input">) {
  return (
    <div
      data-slot="search-field"
      className={cn(
        "group/search flex h-10 min-w-0 [@media(pointer:coarse)]:h-11 items-center gap-2 rounded-md border border-border-color bg-surface-sunken px-3 has-[input:focus]:border-2 has-[input:focus]:border-primary",
        className,
      )}
    >
      <Icon.Search className="pointer-events-none shrink-0 text-text-muted group-has-[input:focus]/search:text-primary" />
      <input
        type="search"
        role="searchbox"
        className="h-full min-w-0 flex-1 bg-transparent text-body text-text caret-primary outline-none placeholder:text-text-muted [&::-webkit-search-cancel-button]:appearance-none"
        {...props}
      />
    </div>
  );
}
