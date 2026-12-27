import type { SessionUser } from "@pwr-bldr/shared";
import type { ReactNode } from "react";
import { NavLink } from "react-router";
import { cn } from "../../lib/cn";
import { Icon } from "../Icon";
import { ShellFrame } from "../shell/AppShell";
import { NavItem } from "../shell/NavItem";
import { Rail, type RailProps } from "../shell/Sidenav";

const SECTIONS = [
  { to: "/account/profile", label: "Profile", icon: <Icon.User /> },
  { to: "/account/security", label: "Security", icon: <Icon.Shield /> },
];

/** The rail of account settings (design "Account sidenav"). Billing is drawn but not built. */
function AccountSidenav(props: RailProps) {
  return (
    <Rail label="Account" brandClassName="h-6" {...props}>
      <NavLink
        to="/programs"
        data-slot="back-link"
        className="relative flex h-9 items-center gap-2 rounded-md px-3 text-body text-text-muted outline-none hover:bg-surface-raised hover:text-text focus-visible:ring-2 focus-visible:ring-focus [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:inset-x-0 [@media(pointer:coarse)]:after:-inset-y-1 [@media(pointer:coarse)]:after:content-['']"
      >
        <Icon.ArrowLeft />
        Back to app
      </NavLink>
      <div className="flex flex-col gap-2 pt-2">
        <p className="px-3 text-caption text-text-muted">ACCOUNT</p>
        <div data-slot="nav-links" className="flex flex-col gap-1">
          {SECTIONS.map(({ to, label, icon }) => (
            <NavItem key={to} to={to} icon={icon}>
              {label}
            </NavItem>
          ))}
        </div>
      </div>
    </Rail>
  );
}

/** Profile and Security under the mobile top bar (design "Account tabs"). Links, as each is a page. */
export function AccountTabs() {
  return (
    <nav
      aria-label="Account sections"
      data-slot="account-tabs"
      className="flex h-9 shrink-0 gap-0.5 rounded-md border border-border-color bg-surface-sunken p-1 md:hidden"
    >
      {SECTIONS.map(({ to, label }) => (
        <NavLink
          key={to}
          to={to}
          className={({ isActive }) =>
            cn(
              "relative flex flex-1 items-center justify-center rounded-sm text-label outline-none focus-visible:ring-2 focus-visible:ring-focus [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:inset-x-0 [@media(pointer:coarse)]:after:-inset-y-[9px] [@media(pointer:coarse)]:after:content-['']",
              isActive ? "bg-surface-raised text-text" : "text-text-muted",
            )
          }
        >
          {label}
        </NavLink>
      ))}
    </nav>
  );
}

/**
 * The frame of account settings: the account rail, and below 768 px the tabs. The content column is
 * 760 px, 40 px from the rail (design "Main": 32/40/64, gap 24; mobile 24/16/48, gap 20).
 */
export function AccountShell({ user, children }: { user?: SessionUser; children: ReactNode }) {
  return (
    <ShellFrame
      user={user}
      section="Account"
      topBarClassName="pl-2"
      rail={(props) => <AccountSidenav {...props} />}
      mainClassName="gap-5 pb-12 md:gap-6 md:px-10 md:pt-8 md:pb-16 [&>*]:w-full [&>*]:max-w-[760px]"
    >
      <AccountTabs />
      {children}
    </ShellFrame>
  );
}
