import { Icon } from "../Icon";
import { IconButton } from "./icon-button";
import type * as React from "react";

// Notice (design component, node 16177): a bordered surface, radius 8, padding 12/16, gap 12, with a
// 16 px icon beside a title (Body, semibold) and a line of detail (Body small, muted).
export function Notice(props: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
  onDismiss?: () => void;
}) {
  const { icon, title, children, onDismiss } = props;
  return (
    <div data-slot="notice" role="note" className="flex gap-3 rounded-md border border-border-color bg-surface px-4 py-3">
      <span className="flex h-5 shrink-0 items-center text-text">{icon}</span>
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="text-body font-semibold text-text">{title}</p>
        <p className="text-body-sm wrap-anywhere text-text-muted">{children}</p>
      </div>
      {onDismiss && (
        <IconButton aria-label="Dismiss" className="shrink-0 text-text" onClick={onDismiss}>
          <Icon.X />
        </IconButton>
      )}
    </div>
  );
}
