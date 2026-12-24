import type { ReactNode } from "react";

interface Props {
  title: string;
  summary?: ReactNode;
  /** A line under the card. */
  footnote?: ReactNode;
  children: ReactNode;
}

/** The centred card of the signed-out screens (design frames "Password reset"). */
export function AuthCard({ title, summary, footnote, children }: Props) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 px-4 py-8">
      <div
        data-slot="auth-card"
        className="flex w-full max-w-105 flex-col gap-5 rounded-lg border border-border-color bg-surface p-8 text-text shadow-menu"
      >
        <div className="flex items-center gap-2">
          <span aria-hidden="true" className="size-5 rounded-sm bg-primary" />
          <span className="text-body-strong">pwr-bldr</span>
        </div>
        <div data-slot="auth-titles" className="flex flex-col gap-1">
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
