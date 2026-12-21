import { Navigate, Outlet } from "react-router";
import { useMe } from "../api/auth";
import { AppShell } from "../components/shell/AppShell";
import { UNEXPECTED } from "../lib/errorMessages";

export function RequireAuth() {
  const me = useMe();

  if (me.isPending) return <p className="p-8 text-body text-text-muted">Loading…</p>;
  if (me.isError) return <p role="alert" className="p-8 text-body text-danger">{UNEXPECTED}</p>;
  if (!me.data) return <Navigate to="/login" replace />;

  return (
    <AppShell user={me.data}>
      <Outlet />
    </AppShell>
  );
}
