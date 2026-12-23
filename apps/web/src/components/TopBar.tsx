import { Link } from "react-router";

// Signed-out header (FR-009; design "Top bar"): 56 px, surface-sunken with a 1 px border, padding
// 0/32 (0/16 below 768 px), the brand alone. Signed-in screens use the sidenav instead (007).
export function TopBar() {
  return (
    <header
      data-slot="top-bar"
      className="flex h-14 items-center justify-between border border-border-color bg-surface-sunken px-4 md:px-8"
    >
      <div className="flex items-center gap-2">
        <span aria-hidden="true" className="size-5 rounded-sm bg-primary" />
        <Link to="/programs" className="text-body-strong text-text [@media(pointer:coarse)]:py-3">
          pwr-bldr
        </Link>
        <span aria-hidden="true" className="text-body text-text-muted">
          /
        </span>
        <Link to="/programs" className="text-body text-text-muted hover:text-text [@media(pointer:coarse)]:py-3">
          Programs
        </Link>
      </div>
    </header>
  );
}
