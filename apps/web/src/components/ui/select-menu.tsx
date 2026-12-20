import * as React from "react";
import { Select as SelectPrimitive } from "radix-ui";
import { cn } from "@/lib/cn";
import { Icon } from "../Icon";

// A select whose open list is the shared menu (design frames "Dialog · New program — Units open"
// and "Day labels open"). Closed it looks like the Select field; open it has a primary border, an
// up chevron, and a menu of the same width with a check on the selected option. A native select
// cannot style its list, so this is used where the design draws the list.
interface Props extends Omit<React.ComponentProps<typeof SelectPrimitive.Trigger>, "value" | "onChange"> {
  value: string;
  onValueChange: (value: string) => void;
  options: readonly (readonly [value: string, label: string])[];
}

export function SelectMenu({ value, onValueChange, options, className, ...props }: Props) {
  return (
    <SelectPrimitive.Root value={value} onValueChange={onValueChange}>
      <SelectPrimitive.Trigger
        data-slot="select-menu"
        className={cn(
          "group/select flex h-9 w-full min-w-0 cursor-pointer items-center gap-2 rounded-md border border-border-color bg-surface-sunken pr-2.5 pl-3 text-left text-body text-text-muted outline-none focus-visible:border-primary data-[state=open]:border-primary [@media(pointer:coarse)]:h-11",
          className,
        )}
        {...props}
      >
        <span className="min-w-0 flex-1 truncate">
          <SelectPrimitive.Value />
        </span>
        <Icon.ChevronDown className="shrink-0 group-data-[state=open]/select:hidden" />
        <Icon.ChevronUp className="hidden shrink-0 group-data-[state=open]/select:block" />
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={4}
          className="z-50 w-(--radix-select-trigger-width) overflow-hidden rounded-md border border-border-color bg-surface-raised p-1 text-text shadow-menu"
        >
          <SelectPrimitive.Viewport className="flex flex-col gap-0.5">
            {options.map(([option, label]) => (
              <SelectPrimitive.Item
                key={option}
                value={option}
                className="flex h-8 shrink-0 cursor-default items-center gap-2 rounded-sm px-2 text-body text-text outline-none select-none data-[highlighted]:bg-accent [@media(pointer:coarse)]:h-11"
              >
                <SelectPrimitive.ItemText>{label}</SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator className="ml-auto">
                  <Icon.Check />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}
