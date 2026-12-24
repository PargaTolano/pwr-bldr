import type { ReactNode } from "react";

/** Title, one line about the page and its actions; stacked below 768 px. */
export function PageHeader({ title, summary, children }: { title: string; summary: string; children?: ReactNode }) {
  const heading = (
    <>
      <h1 className="text-h1 text-text">{title}</h1>
      <p className="text-body text-text-muted">{summary}</p>
    </>
  );
  if (!children) {
    return (
      <div data-slot="page-header" className="flex flex-col gap-1">
        {heading}
      </div>
    );
  }
  return (
    <div data-slot="page-header" className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between md:gap-0">
      <div className="flex flex-col gap-1">{heading}</div>
      {children}
    </div>
  );
}
