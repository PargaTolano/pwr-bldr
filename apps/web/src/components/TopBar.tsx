import { Link } from "react-router";
import { Button } from "./ui/button";

// App top bar (FR-009; design "Top bar"): 56 px, surface-sunken with a 1 px border, padding 0/32
// (0/16 below 768 px). Brand: 20 px primary square (radius 4), "pwr-bldr" Body strong, "/" and the
// section in muted Body, gap 8. Account: email Body small muted (hidden below 768 px) and Log out,
// gap 16. Signed-out pages show the brand alone.
export function TopBar({ email, onLogOut }: { email?: string; onLogOut?: () => void }) {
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
      {email && (
        <div className="flex items-center gap-4">
          <span className="hidden text-body-sm text-text-muted md:inline">{email}</span>
          <Button variant="secondary" onClick={onLogOut}>
            Log out
          </Button>
        </div>
      )}
    </header>
  );
}
