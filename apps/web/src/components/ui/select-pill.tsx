import * as React from "react";
import { cn } from "@/lib/cn";
import { Icon } from "../Icon";

export interface PillOption {
  value: string;
  label: string;
}

// Select pill (design "Program header": Weight unit, Distance unit, Day naming): one hugging pill
// with an optional muted label (Body small) and the value (Label) inside, then a 16 px chevron in
// the text colour. Surface fill, border, radius 8, padding 0/8/0/12, gap 8; 28 px high, or 32 px
// with `size="md"`. A transparent native select covers the whole pill, so any part of it opens
// the list and keyboard and screen-reader behaviour stay native.
export function SelectPill({
  label,
  options,
  value,
  size = "sm",
  className,
  ...props
}: Omit<React.ComponentProps<"select">, "children" | "value" | "size"> & {
  label?: string;
  options: readonly PillOption[];
  value: string;
  size?: "sm" | "md";
}) {
  const shown = options.find((option) => option.value === value)?.label ?? value;
  return (
    <span
      data-slot="select-pill"
      className={cn(
        "relative inline-flex w-fit shrink-0 items-center gap-2 rounded-md border border-border-color bg-surface pr-2 pl-3 has-[select:focus-visible]:ring-2 has-[select:focus-visible]:ring-focus",
        size === "md" ? "h-8" : "h-7",
        className,
      )}
    >
      {label && (
        <span aria-hidden="true" className="text-body-sm text-text-muted">
          {label}
        </span>
      )}
      <span aria-hidden="true" className="text-label text-text">
        {shown}
      </span>
      <Icon.ChevronDown className="pointer-events-none text-text" />
      <select
        value={value}
        className="absolute inset-0 w-full cursor-pointer appearance-none opacity-0 [@media(pointer:coarse)]:-inset-y-2 [@media(pointer:coarse)]:h-auto"
        {...props}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value} className="bg-surface-raised text-text">
            {option.label}
          </option>
        ))}
      </select>
    </span>
  );
}
