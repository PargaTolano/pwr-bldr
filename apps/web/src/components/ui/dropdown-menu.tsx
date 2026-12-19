"use client";

import * as React from "react";
import { cn } from "@/lib/cn";
import { Icon } from "../Icon"
import { DropdownMenu as DropdownMenuPrimitive } from "radix-ui";

// Menus (constitution, Design System; design components "Menu item", "Status menu"): surface-raised,
// border, radius 8, padding 4, 2 px gap, menu shadow; optional Caption heading (padding 4/8);
// items 32 px, padding 0/8, gap 8, radius 4, Body text, accent highlight; the selected item
// ends with a primary check.
const DropdownMenu = DropdownMenuPrimitive.Root;
const DropdownMenuTrigger = DropdownMenuPrimitive.Trigger;
const DropdownMenuGroup = DropdownMenuPrimitive.Group;

function DropdownMenuContent({
  className,
  sideOffset = 4,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Content>) {
  return (
    <DropdownMenuPrimitive.Portal>
      <DropdownMenuPrimitive.Content
        data-slot="dropdown-menu-content"
        sideOffset={sideOffset}
        className={cn(
          "z-50 flex min-w-40 flex-col gap-0.5 overflow-hidden rounded-md border border-border-color bg-surface-raised p-1 text-text shadow-menu",
          className,
        )}
        {...props}
      />
    </DropdownMenuPrimitive.Portal>
  );
}

function DropdownMenuLabel({ className, ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.Label>) {
  return <DropdownMenuPrimitive.Label data-slot="dropdown-menu-label" className={cn("px-2 py-1 text-caption text-text-muted", className)} {...props} />;
}

function DropdownMenuItem({
  className,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.Item>) {
  return (
    <DropdownMenuPrimitive.Item
      data-slot="dropdown-menu-item"
      className={cn(
        "flex h-8 shrink-0 cursor-default items-center gap-2 rounded-sm px-2 text-body text-text outline-none select-none data-[highlighted]:bg-accent data-[disabled]:opacity-50 data-[variant=danger]:text-danger [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...props}
    />
  );
}

// Selectable row: shows a Check when selected (menuitemradio + aria-checked).
function DropdownMenuRadioItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof DropdownMenuPrimitive.RadioItem>) {
  return (
    <DropdownMenuPrimitive.RadioItem
      data-slot="dropdown-menu-radio-item"
      className={cn(
        "flex h-8 shrink-0 cursor-default items-center gap-2 rounded-sm px-2 text-body text-text outline-none select-none data-[highlighted]:bg-accent [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4",
        className,
      )}
      {...props}
    >
      {children}
      <span className="ml-auto flex size-4 items-center justify-center">
        <DropdownMenuPrimitive.ItemIndicator>
          <Icon.Check className="text-primary" />
        </DropdownMenuPrimitive.ItemIndicator>
      </span>
    </DropdownMenuPrimitive.RadioItem>
  );
}

function DropdownMenuRadioGroup(props: React.ComponentProps<typeof DropdownMenuPrimitive.RadioGroup>) {
  return <DropdownMenuPrimitive.RadioGroup {...props} className={cn("flex flex-col gap-0.5", props.className)} />;
}

function DropdownMenuSeparator({ className, ...props }: React.ComponentProps<typeof DropdownMenuPrimitive.Separator>) {
  return <DropdownMenuPrimitive.Separator className={cn("-mx-1 h-px shrink-0 bg-border-color", className)} {...props} />;
}

export {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuItem,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
};
