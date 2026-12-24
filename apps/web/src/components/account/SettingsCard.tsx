import { type ReactNode, useId } from "react";
import { cn } from "../../lib/cn";

/** A card of account settings: title, one line about it, and its fields (design "Card · …"). */
export function SettingsCard({
  slot,
  title,
  description,
  className,
  children,
}: {
  slot: string;
  title: string;
  description: string;
  className: string;
  children: ReactNode;
}) {
  const id = useId();
  return (
    <section
      data-slot={slot}
      aria-labelledby={id}
      className={cn("flex flex-col rounded-lg border border-border-color bg-surface", className)}
    >
      <div className="flex flex-col gap-0.5">
        <h2 id={id} className="text-h3 text-text">
          {title}
        </h2>
        <p className="text-body-sm text-text-muted">{description}</p>
      </div>
      {children}
    </section>
  );
}
