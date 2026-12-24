import type { ReactNode } from "react";
import { cn } from "../../lib/cn";

interface Props {
  title: string;
  summary?: ReactNode;
  /** A line under the card. */
  footnote?: ReactNode;
  children: ReactNode;
  /** A round mark in place of the brand, with everything centred (frame "Password reset · Success"). */
  badge?: ReactNode;
  /** A small label above the title (frame "Password reset · Link expired"). */
  tag?: string;
}

/** The centred card of the signed-out screens (design frames "Password reset"). */
export function AuthCard({ title, summary, footnote, children, badge, tag }: Props) {
  return (
    // Drawn at the top on a phone and centred from there up.
    <main className="flex min-h-dvh flex-col items-center gap-4 px-4 py-8 sm:justify-center">
      <div
        data-slot="auth-card"
        className={cn(
          "flex w-full max-w-105 flex-col gap-5 rounded-lg border border-border-color bg-surface p-5 text-text sm:p-8 sm:shadow-menu",
          badge && "items-center text-center",
        )}
      >
        {badge ? (
          <span className="flex size-14 items-center justify-center rounded-full bg-primary-subtle text-primary">{badge}</span>
        ) : (
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="size-5 rounded-sm bg-primary" />
            <span className="text-body-strong">pwr-bldr</span>
          </div>
        )}
        <div data-slot="auth-titles" className={cn("flex flex-col gap-1", tag && "items-start gap-2")}>
          {tag && <span className="rounded-full bg-danger-subtle px-2 py-0.5 text-caption text-danger">{tag}</span>}
          <h1 className="text-h2">{title}</h1>
          {summary && <p className="text-body text-text-muted">{summary}</p>}
        </div>
        {children}
      </div>
      {footnote && (
        <p data-slot="footnote" className="text-center text-body-sm text-text-muted">
          {footnote}
        </p>
      )}
    </main>
  );
}
