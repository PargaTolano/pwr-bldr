import { useState } from "react";
import { ConfirmIdentity } from "./ConfirmIdentity";
import { PasswordDialog } from "./PasswordDialog";

/** A first password, for an account that signs in with Google only (FR-046). */
export function SetPasswordDialog({ onClose }: { onClose: () => void }) {
  const [confirmed, setConfirmed] = useState(false);
  return (
    <PasswordDialog
      title="Set a password"
      action="Set password"
      done="Your password was set."
      onClose={onClose}
      ready={confirmed}
      // A confirmation lasts 5 minutes: ask again when it ran out.
      onRefused={() => setConfirmed(false)}
      confirmation={() => (
        <ConfirmIdentity
          hasPassword={false}
          action="password"
          confirmed={confirmed}
          onConfirmed={() => setConfirmed(true)}
        />
      )}
    />
  );
}
