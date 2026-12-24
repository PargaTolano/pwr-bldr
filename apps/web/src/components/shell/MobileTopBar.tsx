import { forwardRef } from "react";
import { cn } from "../../lib/cn";
import { Icon } from "../Icon";
import { IconButton } from "../ui/icon-button";

/**
 * The top bar below 768 px (design "Mobile top bar"): 56 px, padding 0/16/0/8. A 44 px menu button,
 * the mark, "pwr-bldr", "/" and the current section (cut off, full text kept).
 */
export const MobileTopBar = forwardRef<HTMLButtonElement, { section: string; onOpen: () => void; className?: string }>(
  function MobileTopBar({ section, onOpen, className }, ref) {
    return (
      <header
        data-slot="mobile-top-bar"
        className={cn("flex h-14 items-center gap-2 border border-border-color bg-surface-sunken px-4 md:hidden", className)}
      >
        <IconButton ref={ref} aria-label="Open navigation" className="size-11" onClick={onOpen}>
          <Icon.Menu className="text-text" />
        </IconButton>
        <span aria-hidden="true" className="size-5 shrink-0 rounded-sm bg-primary" />
        <span className="text-body-strong text-text">pwr-bldr</span>
        <span aria-hidden="true" className="text-body text-text-muted">
          /
        </span>
        <span className="min-w-0 truncate text-body text-text-muted" title={section} aria-label={section}>
          {section}
        </span>
      </header>
    );
  },
);
