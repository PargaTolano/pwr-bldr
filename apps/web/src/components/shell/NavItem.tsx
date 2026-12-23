import type { ReactNode } from "react";
import { NavLink } from "react-router";
import { cn } from "../../lib/cn";

/**
 * A sidenav link (design "Nav item"): 44 px high, radius 8, padding 0/12, gap 8, an icon and Body
 * text. Muted with no fill by default; the current section has the surface-raised fill, text colour and `aria-current="page"`.
 */
export function NavItem({ to, icon, children }: { to: string; icon: ReactNode; children: ReactNode }) {
  return (
    <NavLink
      to={to}
      data-slot="nav-item"
      className={({ isActive }) =>
        cn(
          "flex h-11 items-center gap-2 rounded-md px-3 text-body outline-none focus-visible:ring-2 focus-visible:ring-focus",
          isActive ? "bg-surface-raised text-text" : "text-text-muted hover:bg-surface-raised hover:text-text",
        )
      }
    >
      {icon}
      {children}
    </NavLink>
  );
}
