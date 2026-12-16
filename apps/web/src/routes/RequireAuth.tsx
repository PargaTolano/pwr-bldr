import { useRef, useState } from "react";
import { Link, Navigate, Outlet, useNavigate } from "react-router";
import { toast } from "sonner";
import { useLogout, useMe } from "../api/auth";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { Button } from "../components/ui/button";
import { friendlyMessage, UNEXPECTED } from "../lib/errorMessages";
import { UnsavedContext } from "../lib/unsaved";

export function RequireAuth() {
  const me = useMe();
  const logout = useLogout();
  const navigate = useNavigate();
  const unsaved = useRef(false);
  const [confirming, setConfirming] = useState(false);

  if (me.isPending) return <p className="p-6">Loading…</p>;
  if (me.isError) return <p className="p-6">{UNEXPECTED}</p>;
  if (!me.data) return <Navigate to="/login" replace />;

  const logOut = () => {
    setConfirming(false);
    unsaved.current = false;
    logout.mutate(undefined, {
      onSuccess: () => navigate("/login"),
      onError: (error) => toast.error(friendlyMessage(error, "log out")),
    });
  };

  return (
    <UnsavedContext.Provider value={unsaved}>
      <header className="flex items-center justify-between border-b border-border px-6 py-3">
        <Link to="/programs" className="font-semibold">
          pwr-bldr · Programs
        </Link>
        <div className="flex items-center gap-3 text-sm">
          <span className="hidden text-muted-foreground sm:inline">{me.data.email}</span>
          <Button
            variant="outline"
            size="sm"
            onClick={() => (unsaved.current ? setConfirming(true) : logOut())}
          >
            Log out
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl p-4 sm:p-6">
        <Outlet />
      </main>
      <ConfirmDialog
        open={confirming}
        title="Unsaved changes"
        description="Logging out now loses the changes you have not saved."
        confirmLabel="Log out anyway"
        onConfirm={logOut}
        onCancel={() => setConfirming(false)}
      />
    </UnsavedContext.Provider>
  );
}
