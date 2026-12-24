import { Navigate, Outlet, useLocation } from "react-router";
import { useMe } from "../api/auth";
import { AccountShell } from "../components/account/AccountShell";
import { AppShell } from "../components/shell/AppShell";
import { UNEXPECTED } from "../lib/errorMessages";

export function RequireAuth() {
  const me = useMe();
  const { pathname } = useLocation();

  if (me.isPending) return <p className="p-8 text-body text-text-muted">Loading…</p>;
  if (me.isError) return <p role="alert" className="p-8 text-body text-danger">{UNEXPECTED}</p>;
  if (!me.data) return <Navigate to="/login" replace />;

  const Shell = pathname === "/account" || pathname.startsWith("/account/") ? AccountShell : AppShell;
  return (
    <Shell user={me.data}>
      <Outlet />
    </Shell>
  );
}
