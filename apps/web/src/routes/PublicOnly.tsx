import { Navigate, Outlet } from "react-router";
import { useMe } from "../api/auth";

export function PublicOnly() {
  const me = useMe();
  if (me.isPending) return <p className="p-8 text-body text-text-muted">Loading…</p>;
  return me.data ? <Navigate to="/programs" replace /> : <Outlet />;
}
