import * as React from "react";
import { cn } from "@/lib/cn";
import { Input } from "./input";

/**
 * A text field for a date that reads "Sep 28, 2026" as drawn. It is a native date input: at rest its
 * own locale text is hidden behind the formatted date, and with focus it shows the native editor.
 */
export function DateField({ className, text, ...props }: Omit<React.ComponentProps<"input">, "type"> & { text: string }) {
  return (
    <div data-slot="date-field" className="group/date relative">
      <Input
        type="date"
        className={cn(
          "text-text not-focus:text-transparent not-focus:[&::-webkit-calendar-picker-indicator]:opacity-0",
          className,
        )}
        {...props}
      />
      <span
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 left-[13px] flex items-center text-body text-text group-focus-within/date:hidden"
      >
        {text}
      </span>
    </div>
  );
}
