import { useSignedInAgain } from "../api/auth";
import { friendlyMessage } from "../lib/errorMessages";
import { GooglePopupButton } from "./auth/GoogleButton";
import { AuthForm } from "./AuthForm";
import { Modal } from "./Modal";
import { Button } from "./ui/button";

/** Logging in here keeps the page, and so the draft, mounted. */
export function ReauthDialog({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  const again = useSignedInAgain();
  return (
    <AuthForm
      mode="login"
      onSuccess={onSuccess}
      layout={(form, submit) => (
        <Modal
          open
          onClose={onClose}
          title="Log in to save"
          description="Your session has ended. Your changes are kept while you log in again."
          footer={
            <>
              <Button variant="ghost" onClick={onClose}>
                Cancel
              </Button>
              {submit}
            </>
          }
        >
          {form}
          <GooglePopupButton onSignedIn={() => again.mutate(undefined, { onSuccess })} />
          {again.error && (
            <p role="alert" className="text-body text-danger">
              {friendlyMessage(again.error, "log in")}
            </p>
          )}
        </Modal>
      )}
    />
  );
}
