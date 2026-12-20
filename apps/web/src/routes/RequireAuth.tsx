import { useRef, useState } from "react";
import { Navigate, Outlet, useNavigate } from "react-router";
import { toast } from "sonner";
import { useLogout, useMe } from "../api/auth";
import { ConfirmDialog } from "../components/ConfirmDialog";
import { TopBar } from "../components/TopBar";
import { friendlyMessage, UNEXPECTED } from "../lib/errorMessages";
import { UnsavedContext } from "../lib/unsaved";

export function RequireAuth() {
  const me = useMe();
  const logout = useLogout();
  const navigate = useNavigate();
  const unsaved = useRef(false);
  const [confirming, setConfirming] = useState(false);

  if (me.isPending) return <p className="p-8 text-body text-text-muted">Loading…</p>;
  if (me.isError) return <p role="alert" className="p-8 text-body text-danger">{UNEXPECTED}</p>;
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
      <TopBar
        email={me.data.email}
        onLogOut={() => (unsaved.current ? setConfirming(true) : logOut())}
      />
      {/* Design "Main": 24/16/32 and gap 16 below 768 px; from 768 px 32 px top, 64 px bottom,
          gap 24, and content capped at 1176 px, centred with at least 32 px each side (research R4). */}
      <main
        data-slot="main"
        className="flex flex-col gap-4 px-4 pt-6 pb-8 md:gap-6 md:px-[max(32px,calc((100%-1176px)/2))] md:pt-8 md:pb-16"
      >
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
