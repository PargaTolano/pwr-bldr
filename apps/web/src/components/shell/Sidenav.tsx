import { useTrainees } from "../../api/coaching";
import { Icon } from "../Icon";
import { NavItem } from "./NavItem";
import { SessionBar } from "./SessionBar";

/** The brand mark and name (as the old top bar drew it). */
export function Brand() {
  return (
    <div data-slot="brand" className="flex items-center gap-2 px-3">
      <span aria-hidden="true" className="size-5 rounded-sm bg-primary" />
      <span className="text-body-strong text-text">pwr-bldr</span>
    </div>
  );
}

/**
 * The navigation rail (design "Sidenav"): 216 px, surface-sunken, right border, padding 16/12. The
 * brand, then Programs, Hub, Progress and (for coaches only) Trainees with 4 px between links, and the
 * session bar pinned to the bottom. No workspace switcher (FR-056).
 */
export function Sidenav({ email, onLogOut, className = "w-54" }: { email: string; onLogOut: () => void; className?: string }) {
  const trainees = useTrainees();
  return (
    <nav
      aria-label="Main"
      data-slot="sidenav"
      className={`flex h-full shrink-0 flex-col justify-between gap-4 border-r border-border-color bg-surface-sunken px-3 py-4 ${className}`}
    >
      <div className="flex flex-col gap-4">
      <Brand />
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
        {trainees.data?.isCoach && (
          <NavItem to="/trainees" icon={<Icon.Users />}>
            Trainees
          </NavItem>
        )}
      </div>
      </div>
      <SessionBar email={email} onLogOut={onLogOut} />
    </nav>
  );
}
