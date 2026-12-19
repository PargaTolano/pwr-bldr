import { Link } from "react-router";
import { Button } from "./ui/button";

// App top bar (FR-009): brand + section on the left, signed-in email and Log out on the right.
export function TopBar({ email, onLogOut }: { email: string; onLogOut: () => void }) {
  return (
    <header className="flex h-14 items-center justify-between border-b border-border-color bg-surface-sunken px-4 md:px-8">
      <div className="flex items-center gap-2">
        <span aria-hidden="true" className="h-4 w-[3px] rounded-full bg-primary" />
        <Link to="/programs" className="text-body-strong text-text [@media(pointer:coarse)]:py-3">
          pwr-bldr
        </Link>
        <span aria-hidden="true" className="text-text-muted">/</span>
        <Link to="/programs" className="text-body text-text-muted hover:text-text [@media(pointer:coarse)]:py-3">
          Programs
        </Link>
      </div>
      <div className="flex items-center gap-3">
        <span className="hidden text-body-sm text-text-muted sm:inline">{email}</span>
        <Button variant="secondary" onClick={onLogOut}>
          Log out
        </Button>
      </div>
    </header>
  );
}
