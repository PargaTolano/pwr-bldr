"use client"

import { Icon } from "../Icon"
import { Toaster as Sonner, type ToasterProps } from "sonner"

// Toasts use only Design System tokens: surface-raised, border, radius 8, menu shadow, Body text.
// The app has one dark theme.
const Toaster = ({ ...props }: ToasterProps) => {
  return (
    <Sonner
      theme="dark"
      className="toaster group !font-sans"
      icons={{
        success: <Icon.CircleCheck className="text-primary" />,
        info: <Icon.Info className="text-info" />,
        warning: <Icon.TriangleAlert className="text-warning" />,
        error: <Icon.OctagonX className="text-danger" />,
        loading: <Icon.Loader2 className="animate-spin" />,
      }}
      toastOptions={{
        classNames: { toast: "!text-body !shadow-menu", title: "!text-body", description: "!text-body-sm !text-text-muted" },
      }}
      style={
        {
          "--normal-bg": "var(--surface-raised)",
          "--normal-text": "var(--text)",
          "--normal-border": "var(--border-color)",
          "--border-radius": "8px",
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }
