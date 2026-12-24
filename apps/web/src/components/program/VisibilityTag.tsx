import type { Visibility } from "@pwr-bldr/shared";

/** The program's visibility, for everyone who is not choosing it (design "Visibility", node 9031). */
export function VisibilityTag({ visibility }: { visibility: Visibility }) {
  return (
    <span
      data-slot="visibility-tag"
      className="inline-flex h-[22px] shrink-0 items-center rounded-full border border-border-color px-2 text-caption text-text-muted"
    >
      {visibility === "PUBLIC" ? "Public" : "Private"}
    </span>
  );
}
