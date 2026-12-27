import { useRef } from "react";
import { Navigate, Outlet, useLocation } from "react-router";
import { useMe } from "../api/auth";
import { AccountShell } from "../components/account/AccountShell";
import { AppShell } from "../components/shell/AppShell";
import { Skeleton, SkeletonRegion } from "../components/ui/skeleton";
import { UNEXPECTED } from "../lib/errorMessages";
import { withNext } from "../lib/next";

export function RequireAuth() {
  const me = useMe();
  const { pathname, search } = useLocation();
  // Whoever logs out here is done with this page: the next person to log in does not land on it.
  const wasSignedIn = useRef(false);
  if (me.data) wasSignedIn.current = true;

  if (me.isError) return <p role="alert" className="p-8 text-body text-danger">{UNEXPECTED}</p>;
  if (!me.isPending && !me.data) {
    const next = wasSignedIn.current || pathname === "/" ? null : pathname + search;
    return <Navigate to={withNext("/login", next)} replace />;
  }

  const Shell = pathname === "/account" || pathname.startsWith("/account/") ? AccountShell : AppShell;
  // While the session is being checked: the app's layout, with blocks in place of user data.
  return (
    <Shell user={me.data ?? undefined}>
      {me.data ? (
        <Outlet />
      ) : (
        <SkeletonRegion className="flex flex-col gap-4">
          <Skeleton className="h-24" />
          <Skeleton className="h-64" />
          <Skeleton className="h-64" />
        </SkeletonRegion>
      )}
    </Shell>
  );
}
