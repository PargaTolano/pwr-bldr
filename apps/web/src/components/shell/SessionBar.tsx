import { handleFromEmail, initials } from "../../lib/handle";
import { Icon } from "../Icon";
import { Button } from "../ui/button";

/**
 * The signed-in user at the foot of the sidenav (design "Session bar"): top border, 12 px top
 * padding and gap; a 36 px avatar with initials, the handle and the email (cut off, full text
 * kept), and a full-width Secondary Log out, 44 px high.
 */
export function SessionBar({ email, onLogOut }: { email: string; onLogOut: () => void }) {
  const handle = handleFromEmail(email);
  return (
    <div data-slot="session-bar" className="flex flex-col gap-3 border-t border-border-color pt-3">
      <div className="flex h-10 min-w-0 items-center gap-2 px-1">
        <span
          aria-hidden="true"
          data-slot="session-avatar"
          className="flex size-9 shrink-0 items-center justify-center rounded-full bg-secondary text-label text-text"
        >
          {initials(handle, 2)}
        </span>
        <div className="flex min-w-0 flex-col">
          <span className="truncate text-body-strong text-text" title={handle}>
            {handle}
          </span>
          <span className="truncate text-caption text-text-muted" title={email}>
            {email}
          </span>
        </div>
      </div>
      <Button variant="secondary" className="h-11 w-full" onClick={onLogOut}>
        <Icon.LogOut className="text-danger" />
        Log out
      </Button>
    </div>
  );
}
