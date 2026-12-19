import * as React from "react";
import { cn } from "@/lib/cn";

// Set-table value cell (constitution, Design System; design component "Cell input"): 28 px high,
// padding 0/8, radius 4, Code text right-aligned. States: Default (surface-sunken, border),
// Empty (muted "—"), Focus (2 px primary border), Error (danger-subtle fill, danger border and
// text), Read only (no fill, no border). On touch screens it is 44 px high (FR-007): a native
// field cannot take an invisible hit area.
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
          "h-7 w-full min-w-0 rounded-sm px-2 text-right [@media(pointer:coarse)]:h-11 text-code text-text outline-none placeholder:text-text-muted",
          readOnly
            ? "border-0 bg-transparent"
            : "border border-border-color bg-surface-sunken focus:border-2 focus:border-primary",
          "aria-[invalid=true]:border-danger aria-[invalid=true]:bg-danger-subtle aria-[invalid=true]:text-danger",
          className,
        )}
        {...props}
      />
    );
  },
);
