"use client"

import * as React from "react"
import { cn } from "@/lib/cn"
import { Icon } from "../Icon"
import { Dialog as DialogPrimitive } from "radix-ui"
import { IconButton } from "./icon-button"

// Dialog shell (constitution, Design System; design frames "Dialog · …"): 560 px wide (540 for
// short forms), surface, border, radius 12, menu shadow. Header 20/16/16/24 with a Heading 3
// title, an optional Body small subtitle 4 px below and a close icon button; body 0/24/24/24;
// a 1 px divider; footer surface-sunken 16/24, gap 8, right-aligned. Below 768 px the dialog
// fits the viewport: the body scrolls and the footer stays in view.

export const dialogShell = {
  overlay:
    "fixed inset-0 z-50 bg-background/70 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0",
  content:
    "fixed top-1/2 left-1/2 z-50 flex max-h-[calc(100dvh-32px)] w-[calc(100%-32px)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-lg border border-border-color bg-surface text-text shadow-menu outline-none data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[width=default]:max-w-[560px] data-[width=narrow]:max-w-[540px]",
  header: "flex shrink-0 items-center pt-5 pr-4 pb-4 pl-6",
  titles: "flex min-w-0 flex-1 flex-col gap-1",
  title: "text-h3 text-text",
  description: "text-body-sm text-text-muted",
  body: "flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-6 pb-6 *:shrink-0",
  divider: "h-px shrink-0 bg-border-color",
  footer: "flex shrink-0 items-center justify-end gap-2 rounded-b-[11px] bg-surface-sunken px-6 py-4",
}

export type DialogWidth = "default" | "narrow"

function Dialog(props: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return <DialogPrimitive.Root {...props} />
}

function DialogTrigger(props: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />
}

function DialogClose(props: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />
}

function DialogContent({
  className,
  children,
  width = "default",
  ...props
}: React.ComponentProps<typeof DialogPrimitive.Content> & { width?: DialogWidth }) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay data-slot="dialog-overlay" className={dialogShell.overlay} />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        data-width={width}
        className={cn(dialogShell.content, className)}
        {...props}
      >
        {children}
      </DialogPrimitive.Content>
    </DialogPrimitive.Portal>
  )
}

/** Header with the title block and the close button. */
function DialogHeader({ className, children, ...props }: React.ComponentProps<"div">) {
  return (
    <div data-slot="dialog-header" className={cn(dialogShell.header, className)} {...props}>
      <div className={dialogShell.titles}>{children}</div>
      <DialogPrimitive.Close asChild>
        <IconButton aria-label="Close" className="text-text">
          <Icon.X />
        </IconButton>
      </DialogPrimitive.Close>
    </div>
  )
}

function DialogTitle({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return <DialogPrimitive.Title data-slot="dialog-title" className={cn(dialogShell.title, className)} {...props} />
}

function DialogDescription({ className, ...props }: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn(dialogShell.description, className)}
      {...props}
    />
  )
}

function DialogBody({ className, ...props }: React.ComponentProps<"div">) {
  return <div data-slot="dialog-body" className={cn(dialogShell.body, className)} {...props} />
}

/** Divider plus footer: actions right-aligned, Ghost Cancel before the Primary action. */
function DialogFooter({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <>
      <div data-slot="dialog-divider" aria-hidden="true" className={dialogShell.divider} />
      <div data-slot="dialog-footer" className={cn(dialogShell.footer, className)} {...props} />
    </>
  )
}

export {
  Dialog,
  DialogBody,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
}
