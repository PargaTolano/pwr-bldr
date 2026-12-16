import { useEffect } from "react";
import { useBlocker } from "react-router";
import { useUnsaved } from "../lib/unsaved";
import { ConfirmDialog } from "./ConfirmDialog";

/** Warns before leaving the program, or closing the page, with an unsaved draft. */
export function UnsavedChangesGuard({ dirty }: { dirty: boolean }) {
  const unsaved = useUnsaved();
  unsaved.current = dirty;
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      unsaved.current && currentLocation.pathname !== nextLocation.pathname,
  );

  useEffect(() => () => void (unsaved.current = false), [unsaved]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  return (
    <ConfirmDialog
      open={blocker.state === "blocked"}
      title="Unsaved changes"
      description="Leaving now loses the changes you have not saved."
      confirmLabel="Leave without saving"
      onCancel={() => blocker.reset?.()}
      onConfirm={() => blocker.proceed?.()}
    />
  );
}
