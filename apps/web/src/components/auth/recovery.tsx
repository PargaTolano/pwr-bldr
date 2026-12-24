import { Link } from "react-router";
import { Icon } from "../Icon";
import { Button } from "../ui/button";

/** The same for every request, so that it says nothing about the account (FR-062). */
export const NEUTRAL = "If an account matches, we sent instructions. Check your messages.";

export const FOOTNOTE = "Didn't ask for this? Ignore the link — your password stays the same.";

export const SIGNED_OUT_LINE = "All your other devices will be signed out.";

export function BackToSignIn() {
  return (
    <Button asChild variant="ghost" className="w-full">
      <Link to="/login">
        <Icon.ArrowLeft />
        Back to sign in
      </Link>
    </Button>
  );
}
