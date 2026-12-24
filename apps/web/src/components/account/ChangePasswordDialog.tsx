import { useState } from "react";
import { ConfirmIdentity } from "./ConfirmIdentity";
import { PasswordDialog } from "./PasswordDialog";

export function ChangePasswordDialog({ onClose }: { onClose: () => void }) {
  const [current, setCurrent] = useState("");
  return (
    <PasswordDialog
      title="Change password"
      done="Your password was changed."
      onClose={onClose}
      currentPassword={current}
      ready={!!current}
      confirmation={(error) => (
        <ConfirmIdentity
          hasPassword
          value={current}
          onChange={setCurrent}
          error={error?.fieldErrors?.currentPassword?.join(" ")}
        />
      )}
    />
  );
}
