import type { SessionUser } from "@pwr-bldr/shared";
import { useRef, useState, type ReactNode } from "react";
import { useLocation, useNavigate } from "react-router";
import { toast } from "sonner";
import { useLogout } from "../../api/auth";
import { friendlyMessage } from "../../lib/errorMessages";
import { UnsavedContext } from "../../lib/unsaved";
import { ConfirmDialog } from "../ConfirmDialog";
import { MobileTopBar } from "./MobileTopBar";
import { NavDrawer } from "./NavDrawer";
import { type RailProps, Sidenav } from "./Sidenav";
import { cn } from "../../lib/cn";

const SECTIONS: [string, string][] = [
  ["/hub", "Hub"],
  ["/progress", "Progress"],
  ["/trainees", "Trainees"],
  ["/programs", "Programs"],
];
/** A profile is named by its handle (design "Profile · Public view · Mobile"). */
const profileOf = (pathname: string) => (pathname.startsWith("/@") ? safeDecode(pathname.slice(1)) : null);
const safeDecode = (text: string) => {
  try {
    return decodeURIComponent(text);
  } catch {
    return text;
  }
};
const sectionOf = (pathname: string) =>
  profileOf(pathname) ?? SECTIONS.find(([prefix]) => pathname.startsWith(prefix))?.[1] ?? "Programs";

interface FrameProps {
  user?: SessionUser;
  /** Named in the mobile top bar. */
  section: string;
  rail: (props: RailProps) => ReactNode;
  /** Spacing and width of the content column. */
  mainClassName: string;
  topBarClassName?: string;
  children: ReactNode;
}

const sectionMain =
  "md:gap-6 md:px-6 md:pt-8 md:pb-16 pb-8 gap-4 [&>*]:mx-auto [&>*]:w-full [&>*]:max-w-[1176px]";

/** The frame of the app's screens. */
export function AppShell({ user, children }: { user?: SessionUser; children: ReactNode }) {
  const { pathname } = useLocation();
  return (
    // Design "Main": 24/16/32 and gap 16 below 768 px; from 768 px 32 px top, 64 px bottom, gap 24,
    // and content capped at 1176 px, centred with at least 32 px each side.
    <ShellFrame
      user={user}
      section={sectionOf(pathname)}
      rail={(props) => <Sidenav {...props} />}
      topBarClassName={profileOf(pathname) ? "pl-2" : undefined}
      mainClassName={cn(sectionMain, profileOf(pathname) && "gap-7 max-md:pt-5 max-md:pb-12 md:gap-8")}
    >
      {children}
    </ShellFrame>
  );
}

/**
 * The frame of every signed-in screen (007 US7): from 768 px a sticky full-height rail beside the
 * content, below it a top bar and a drawer. It owns the log-out flow with the unsaved-changes
 * confirmation. The content column keeps the old main padding and width rules (research R4).
 */
export function ShellFrame({ user, section, rail, mainClassName, topBarClassName, children }: FrameProps) {
  const logout = useLogout();
  const navigate = useNavigate();
  const unsaved = useRef(false);
  const menu = useRef<HTMLButtonElement>(null);
  const [confirming, setConfirming] = useState(false);
  const [drawer, setDrawer] = useState(false);

  const logOut = () => {
    setConfirming(false);
    setDrawer(false);
    unsaved.current = false;
    logout.mutate(undefined, {
      onSuccess: () => navigate("/login"),
      onError: (error) => toast.error(friendlyMessage(error, "log out")),
    });
  };
  const requestLogOut = () => (unsaved.current ? setConfirming(true) : logOut());

  return (
    <UnsavedContext.Provider value={unsaved}>
      <div className="flex min-h-dvh flex-col md:flex-row">
        <MobileTopBar ref={menu} section={section} className={topBarClassName} onOpen={() => setDrawer(true)} />
        <div className="max-md:hidden md:sticky md:top-0 md:h-dvh md:shrink-0">
          {rail({ user, onLogOut: requestLogOut })}
        </div>
        <NavDrawer open={drawer} onOpenChange={setDrawer} returnFocus={() => menu.current?.focus()}>
          {rail({ user, onLogOut: requestLogOut, className: "w-70" })}
        </NavDrawer>
        <main data-slot="main" className={cn("flex min-w-0 flex-1 flex-col px-4 pt-6", mainClassName)}>
          {children}
        </main>
      </div>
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
