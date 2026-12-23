import { Dialog as DialogPrimitive } from "radix-ui";
import { useLocation } from "react-router";
import { useEffect } from "react";
import { Sidenav } from "./Sidenav";

/**
 * The navigation drawer below 768 px: the sidenav at 280 px over a 64% black scrim. A radix dialog,
 * so focus is trapped, Escape and a scrim click close it, and focus returns to the menu button.
 * It also closes on navigation.
 */
export function NavDrawer({
  open,
  onOpenChange,
  email,
  onLogOut,
  returnFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  email: string;
  onLogOut: () => void;
  returnFocus: () => void;
}) {
  const { pathname } = useLocation();
  useEffect(() => onOpenChange(false), [pathname]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay data-slot="nav-scrim" className="fixed inset-0 z-50 bg-scrim" />
        <DialogPrimitive.Content
          data-slot="nav-drawer"
          aria-describedby={undefined}
          className="fixed inset-y-0 left-0 z-50 w-70 outline-none"
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            returnFocus();
          }}
        >
          <DialogPrimitive.Title className="sr-only">Navigation</DialogPrimitive.Title>
          <Sidenav email={email} onLogOut={onLogOut} className="w-70" />
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
