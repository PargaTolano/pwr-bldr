import { Navigate, Outlet } from "react-router";
import { useMe } from "../api/auth";
import { SkeletonRegion } from "../components/ui/skeleton";
import { useNext } from "../lib/next";

export function PublicOnly() {
  const me = useMe();
  const next = useNext();
  // An empty background: these screens never show the app's layout.
  if (me.isPending) return <SkeletonRegion className="min-h-dvh" />;
  return me.data ? <Navigate to={next ?? "/programs"} replace /> : <Outlet />;
}
