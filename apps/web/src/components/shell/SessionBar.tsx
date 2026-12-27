import type { SessionUser } from "@pwr-bldr/shared";
import { Link } from "react-router";
import { Icon } from "../Icon";
import { Avatar } from "../ui/avatar";
import { Button } from "../ui/button";
import { Skeleton } from "../ui/skeleton";

/**
 * The signed-in user at the foot of the sidenav (design "Session bar"): top border, 12 px top
 * padding and gap; a 36 px picture, the handle and the email (cut off, full text kept) as one link
 * to account settings, and a full-width Secondary Log out, 44 px high. While the session is being
 * checked there is no user yet: one block stands in for the link.
 */
export function SessionBar({ user, onLogOut }: { user?: SessionUser; onLogOut: () => void }) {
  const handle = user && `@${user.handle}`;
  return (
    <div data-slot="session-bar" className="flex flex-col gap-3 border-t border-border-color pt-3">
      {user ? (
        <Link
          to="/account/profile"
          aria-label={`Account settings, ${handle}`}
          className="relative flex h-10 min-w-0 items-center gap-2 rounded-md px-1 outline-none hover:bg-surface-raised focus-visible:ring-2 focus-visible:ring-focus [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:inset-x-0 [@media(pointer:coarse)]:after:-inset-y-0.5 [@media(pointer:coarse)]:after:content-['']"
        >
          <Avatar
            src={user.pictureUrl}
            handle={user.handle}
            data-slot="session-avatar"
            className="size-9 bg-secondary text-label"
          />
          <span className="flex min-w-0 flex-col">
            <span className="truncate text-body-strong text-text" title={handle}>
              {handle}
            </span>
            <span className="truncate text-caption text-text-muted" title={user.email}>
              {user.email}
            </span>
          </span>
        </Link>
      ) : (
        <Skeleton className="h-10 shrink-0" />
      )}
      <Button variant="secondary" className="h-11 w-full" onClick={onLogOut}>
        <Icon.LogOut className="text-danger" />
        Log out
      </Button>
    </div>
  );
}
