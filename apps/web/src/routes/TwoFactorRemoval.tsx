import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router";
import { useRemovalLink } from "../api/auth";
import { ApiError } from "../api/client";
import { AuthCard } from "../components/auth/AuthCard";
import { Button } from "../components/ui/button";
import { longDate } from "../lib/dates";
import { friendlyMessage } from "../lib/errorMessages";

/** Where the links of the two-factor removal emails land (FR-079, FR-080). */
export function TwoFactorRemoval({ kind }: { kind: "confirm" | "cancel" }) {
  const [params, setParams] = useSearchParams();
  // Kept here so the token can leave the address bar and the history at once.
  const [token] = useState(() => params.get("token"));
  const link = useRemovalLink(kind, token);

  useEffect(() => {
    if (params.has("token")) setParams({}, { replace: true });
  }, [params, setParams]);

  const expired = link.error instanceof ApiError && link.error.code === "link_expired";
  let title = kind === "confirm" ? "Remove two-factor" : "Cancel the removal";
  let summary = "One moment…";
  if (expired) {
    title = "This link has expired";
    summary = "These links work once. Log in to see where your account stands.";
  } else if (link.error) {
    summary = friendlyMessage(link.error, "open the link");
  } else if (link.isSuccess && kind === "cancel") {
    title = "Removal cancelled";
    summary = "Two-factor stays as it was. If you did not ask to remove it, reset your password.";
  } else if (link.data) {
    title = "The 7-day wait has started";
    summary = `Two-factor will be removed on ${longDate(link.data.removeAt)}. We emailed you a link to cancel.`;
  }

  return (
    <AuthCard title={title} summary={<span role="status">{summary}</span>}>
      <Button asChild variant="secondary" className="w-full">
        <Link to="/login">Back to sign in</Link>
      </Button>
    </AuthCard>
  );
}
