import { useEffect } from "react";
import { useSearchParams } from "react-router";
import { tellOpener } from "../lib/google";

/** Where a Google popup ends: it tells the page that opened it and closes itself. */
export function AuthPopup() {
  const [params] = useSearchParams();
  const error = params.get("error") ?? undefined;

  useEffect(() => {
    tellOpener(error ? { error } : {});
    window.close();
  }, [error]);

  return (
    <p role="status" className="p-8 text-body text-text-muted">
      You can close this window.
    </p>
  );
}
