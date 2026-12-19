"use client";

import * as React from "react";
import { cn } from "@/lib/cn";
import { Collapsible as CollapsiblePrimitive } from "radix-ui";
import { Icon } from "../Icon";

// Controlled collapsible with a chevron trigger named "Collapse {name}" / "Expand {name}" (FR-019, contracts/ui.md).
export function CollapsibleSection({
  name,
  open,
  onOpenChange,
  header,
  children,
  className,
}: {
  name: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  header: React.ReactNode;
  children?: React.ReactNode;
  className?: string;
}) {
  return (
    <CollapsiblePrimitive.Root open={open} onOpenChange={onOpenChange} className={cn("flex flex-col", className)}>
      <div className="flex items-center gap-2">
        <CollapsiblePrimitive.Trigger asChild>
          <button
            type="button"
            aria-label={`${open ? "Collapse" : "Expand"} ${name}`}
            aria-expanded={open}
            className="flex size-7 shrink-0 items-center justify-center rounded-sm text-text-muted hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-focus [@media(pointer:coarse)]:size-11"
          >
            {open ? <Icon.ChevronDown /> : <Icon.ChevronRight />}
          </button>
        </CollapsiblePrimitive.Trigger>
        <div className="min-w-0 flex-1">{header}</div>
      </div>
      <CollapsiblePrimitive.Content>{children}</CollapsiblePrimitive.Content>
    </CollapsiblePrimitive.Root>
  );
}
