import * as React from "react";
import { cn } from "cn";

// Set-table value cell (FR-026, contracts/ui.md). States: default, empty ("—"), focus, error, read-only.
export const CellInput = React.forwardRef<HTMLInputElement, React.ComponentProps<"input"> & { invalid?: boolean; readOnly?: boolean }>(
  function CellInput({ className, invalid, readOnly, ...props }, ref) {
    return (
      <input
        ref={ref}
        data-slot="cell-input"
        aria-invalid={invalid || undefined}
        readOnly={readOnly}
        inputMode="decimal"
        placeholder="—"
        className={cn(
          "h-7 w-full min-w-0 rounded-sm px-2 text-right text-code text-text outline-none placeholder:text-text-muted",
          readOnly
            ? "bg-transparent border border-transparent"
            : "border border-border-color bg-surface-sunken focus:border-focus focus:ring-1 focus:ring-focus",
          "aria-[invalid=true]:border-danger aria-[invalid=true]:bg-danger-subtle aria-[invalid=true]:text-danger",
          className,
        )}
        {...props}
      />
    );
  },
);
