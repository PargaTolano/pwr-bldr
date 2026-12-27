import { Navigate, Outlet } from "react-router";
import { useMe } from "../api/auth";
import { SkeletonRegion } from "../components/ui/skeleton";

export function PublicOnly() {
  const me = useMe();
  // An empty background: these screens never show the app's layout.
  if (me.isPending) return <SkeletonRegion className="min-h-dvh" />;
  return me.data ? <Navigate to="/programs" replace /> : <Outlet />;
}
