import type { SessionUser } from "@pwr-bldr/shared";
import type { ReactNode } from "react";
import { useTrainees } from "../../api/coaching";
import { Icon } from "../Icon";
import { Skeleton } from "../ui/skeleton";
import { NavItem } from "./NavItem";
import { SessionBar } from "./SessionBar";

/** The brand mark and name (as the old top bar drew it). */
export function Brand({ className = "" }: { className?: string }) {
  return (
    <div data-slot="brand" className={`flex items-center gap-2 px-3 ${className}`}>
      <span aria-hidden="true" className="size-5 rounded-sm bg-primary" />
      <span className="text-body-strong text-text">pwr-bldr</span>
    </div>
  );
}

export interface RailProps {
  /** Unknown while the session is being checked. */
  user?: SessionUser;
  onLogOut: () => void;
  className?: string;
}

/**
 * The navigation rail (design "Sidenav"): 216 px, surface-sunken, right border, padding 16/12, the
 * brand and the links at the top and the session bar pinned to the bottom.
 */
export function Rail({
  label,
  user,
  onLogOut,
  className = "w-54",
  brandClassName,
  children,
}: RailProps & { label: string; brandClassName?: string; children: ReactNode }) {
  return (
    <nav
      aria-label={label}
      data-slot="sidenav"
      className={`flex h-full shrink-0 flex-col justify-between gap-4 border-r border-border-color bg-surface-sunken px-3 py-4 ${className}`}
    >
      <div className="flex flex-col gap-4">
        <Brand className={brandClassName} />
        {children}
      </div>
      <SessionBar user={user} onLogOut={onLogOut} />
    </nav>
  );
}

/**
 * The app's rail: Programs, Hub, Progress and (for coaches only) Trainees with 4 px between links, and the
 * session bar pinned to the bottom. No workspace switcher (FR-056).
 */
export function Sidenav(props: RailProps) {
  // Which links there are depends on the user, so a block stands in for them until it is known.
  return (
    <Rail label="Main" brandClassName={props.user ? undefined : "h-6"} {...props}>
      {props.user ? <AppLinks /> : <Skeleton className="h-13.5 shrink-0" />}
    </Rail>
  );
}

function AppLinks() {
  const trainees = useTrainees();
  return (
    <div data-slot="nav-links" className="flex flex-col gap-1">
      <NavItem to="/programs" icon={<Icon.Programs />}>
        Programs
      </NavItem>
      <NavItem to="/hub" icon={<Icon.Globe />}>
        Hub
      </NavItem>
      <NavItem to="/progress" icon={<Icon.Progress />}>
        Progress
      </NavItem>
      {trainees.data && (trainees.data.isCoach || trainees.data.requests.length > 0) && (
        <NavItem to="/trainees" icon={<Icon.Users />}>
          Trainees
        </NavItem>
      )}
    </div>
  );
}
