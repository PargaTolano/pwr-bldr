import type { ReactNode } from "react";

/** One part of a profile: title, a line about it, and an action at its end (design "Section header"). */
export function ProfileSection(props: { slot: string; title: string; description: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section data-slot={props.slot} aria-label={props.title} className="flex flex-col gap-3">
      <div data-slot="section-header" className="flex flex-col gap-2 lg:flex-row lg:items-end lg:justify-between lg:gap-0">
        <div className="flex flex-col gap-0.5">
          <h2 className="text-h3 text-text">{props.title}</h2>
          <p className="text-body-sm text-text-muted">{props.description}</p>
        </div>
        {props.action}
      </div>
      {props.children}
    </section>
  );
}

/** The look of a section's action, as a link or a button. */
export const sectionAction =
  "relative self-start rounded-sm text-label text-primary outline-none hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-focus lg:self-auto [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:-inset-y-3.5 [@media(pointer:coarse)]:after:inset-x-0 [@media(pointer:coarse)]:after:content-['']";
