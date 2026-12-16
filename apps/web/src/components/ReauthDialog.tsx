import { AuthForm } from "./AuthForm";
import { Modal } from "./Modal";

/** Logging in here keeps the page, and so the draft, mounted. */
export function ReauthDialog({ onClose, onSuccess }: { onClose: () => void; onSuccess: () => void }) {
  return (
    <Modal
      open
      onClose={onClose}
      title="Log in to save"
      description="Your session has ended. Your changes are kept while you log in again."
    >
      <AuthForm mode="login" onSuccess={onSuccess} />
    </Modal>
  );
}
