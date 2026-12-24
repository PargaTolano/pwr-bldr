import type { ReactNode } from "react";
import { cn } from "../../lib/cn";
import { Badge } from "../ui/badge";

export interface Status {
  label: string;
  tone: "success" | "warning" | "neutral";
}

/** One method, contact or action of Security: icon, name with status, a line and its button. */
export function SecurityRow({
  icon,
  title,
  status = [],
  description,
  danger,
  children,
}: {
  icon: ReactNode;
  title: string;
  status?: Status[];
  description: string;
  danger?: boolean;
  /** The button, under the text on a phone. */
  children?: ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 border-t border-border-color py-4 md:items-center md:gap-4">
      <span
        aria-hidden="true"
        className={cn(
          "flex size-9 shrink-0 items-center justify-center rounded-md",
          danger ? "bg-danger-subtle text-danger" : "bg-surface-raised text-text",
        )}
      >
        {icon}
      </span>
      <div className="flex min-w-0 flex-1 flex-col items-start gap-3 md:flex-row md:items-center md:gap-4">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-body-strong text-text">
            {title}
            {status.map(({ label, tone }) => (
              <Badge
                key={label}
                tone={tone}
                className={cn("px-2", tone === "neutral" && "h-5.5 border border-border-color bg-transparent")}
              >
                {label}
              </Badge>
            ))}
          </p>
          <p className="text-body-sm wrap-anywhere text-text-muted">{description}</p>
        </div>
        {children}
      </div>
    </div>
  );
}
