import * as React from "react"
import { cn } from "@/lib/cn"

function Table({ className, ...props }: React.ComponentProps<"table">) {
  return (
    <div
      data-slot="table-container"
      className="relative w-full overflow-x-auto"
    >
      <table
        data-slot="table"
        className={cn("w-full caption-bottom text-body", className)}
        {...props}
      />
    </div>
  )
}

function TableHeader({ className, ...props }: React.ComponentProps<"thead">) {
  return (
    <thead
      data-slot="table-header"
      className={cn("[&_tr]:border-b", className)}
      {...props}
    />
  )
}

function TableBody({ className, ...props }: React.ComponentProps<"tbody">) {
  return (
    <tbody
      data-slot="table-body"
      className={cn("[&_tr:last-child]:border-0", className)}
      {...props}
    />
  )
}

function TableFooter({ className, ...props }: React.ComponentProps<"tfoot">) {
  return (
    <tfoot
      data-slot="table-footer"
      className={cn(
        "border-t border-border-color bg-surface-sunken font-medium [&>tr]:last:border-b-0",
        className
      )}
      {...props}
    />
  )
}

function TableRow({ className, ...props }: React.ComponentProps<"tr">) {
  return (
    <tr
      data-slot="table-row"
      className={cn(
        "border-b border-border-color transition-colors hover:bg-surface-raised data-[state=selected]:bg-surface-raised",
        className
      )}
      {...props}
    />
  )
}

function TableHead({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      data-slot="table-head"
      className={cn(
        "h-10 px-2 text-left align-middle font-medium whitespace-nowrap text-text [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]",
        className
      )}
      {...props}
    />
  )
}

function TableCell({ className, ...props }: React.ComponentProps<"td">) {
  return (
    <td
      data-slot="table-cell"
      className={cn(
        "p-2 align-middle whitespace-nowrap [&:has([role=checkbox])]:pr-0 [&>[role=checkbox]]:translate-y-[2px]",
        className
      )}
      {...props}
    />
  )
}

function TableCaption({
  className,
  ...props
}: React.ComponentProps<"caption">) {
  return (
    <caption
      data-slot="table-caption"
      className={cn("mt-4 text-body text-text-muted", className)}
      {...props}
    />
  )
}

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
  Table,
  TableHeader,
  TableBody,
  TableFooter,
  TableHead,
  TableRow,
  TableCell,
  TableCaption,
}
