"use client";

import * as React from "react";
import { Collapsible as CollapsiblePrimitive } from "radix-ui";
import { Icon } from "../Icon";

// Controlled collapsible section (FR-019, contracts/ui.md). The section element is the card itself
// (its props go on it); the header is drawn by the caller and receives the chevron to place first:
// a 16 px muted icon (design "Chevron") whose target is 28 px, or 44 px on touch screens, without
// changing what is seen. The trigger is named "Collapse {name}" / "Expand {name}".
export function CollapsibleSection({
  name,
  open,
  onOpenChange,
  header,
  children,
  ref,
  ...props
}: Omit<React.ComponentProps<"section">, "children"> & {
  name: string;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  header: (chevron: React.ReactNode) => React.ReactNode;
  children?: React.ReactNode;
}) {
  const chevron = (
    <CollapsiblePrimitive.Trigger asChild>
      <button
        type="button"
        aria-label={`${open ? "Collapse" : "Expand"} ${name}`}
        aria-expanded={open}
        data-slot="chevron"
        className="relative flex size-4 shrink-0 items-center justify-center rounded-sm text-text-muted outline-none after:absolute after:-inset-1.5 after:content-[''] hover:text-text focus-visible:ring-2 focus-visible:ring-focus [@media(pointer:coarse)]:after:-inset-3.5"
      >
        {open ? <Icon.ChevronDown /> : <Icon.ChevronRight />}
      </button>
    </CollapsiblePrimitive.Trigger>
  );
  return (
    <CollapsiblePrimitive.Root open={open} onOpenChange={onOpenChange} asChild>
      <section ref={ref} {...props}>
        {header(chevron)}
        <CollapsiblePrimitive.Content asChild>{children}</CollapsiblePrimitive.Content>
      </section>
    </CollapsiblePrimitive.Root>
  );
}
