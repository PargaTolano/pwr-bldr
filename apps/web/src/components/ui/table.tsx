import * as React from "react"
import { cn } from "@/lib/cn"

// Data table (constitution, Design System; design "Table" in Program list): container surface,
// border, radius 12; header row 40 px surface-sunken with Caption muted labels; body rows 60 px
// with a 1 px top border and a surface-raised hover; rows pad 0/8 and cells pad 0/16. Built from
// ARIA table roles so rows can be laid out as drawn. Column widths come from the caller.
function DataTable({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      role="table"
      data-slot="data-table"
      className={cn("flex min-w-0 flex-col overflow-hidden rounded-lg border border-border-color bg-surface", className)}
      {...props}
    />
  )
}

function DataTableHeader({ className, ...props }: React.ComponentProps<"div">) {
  return <div role="rowgroup" data-slot="data-table-header" className={cn("flex flex-col", className)} {...props} />
}

function DataTableBody({ className, ...props }: React.ComponentProps<"div">) {
  return <div role="rowgroup" data-slot="data-table-body" className={cn("flex flex-col", className)} {...props} />
}

function DataTableHeaderRow({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      role="row"
      data-slot="data-table-header-row"
      className={cn("flex h-10 items-center bg-surface-sunken px-2", className)}
      {...props}
    />
  )
}

function DataTableRow({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      role="row"
      data-slot="data-table-row"
      className={cn("flex h-15 items-center border-t border-border-color px-2 transition-colors hover:bg-surface-raised", className)}
      {...props}
    />
  )
}

function DataTableHead({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      role="columnheader"
      data-slot="data-table-head"
      className={cn("min-w-0 px-4 text-left text-caption whitespace-nowrap text-text-muted", className)}
      {...props}
    />
  )
}

function DataTableCell({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div role="cell" data-slot="data-table-cell" className={cn("min-w-0 px-4 text-body text-text", className)} {...props} />
  )
}

export {
  DataTable,
  DataTableBody,
  DataTableCell,
  DataTableHead,
  DataTableHeader,
  DataTableHeaderRow,
  DataTableRow,
}
