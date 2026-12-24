import { type FormEvent, useId, useState } from "react";
import { toast } from "sonner";
import { useUnlinkGoogle } from "../../api/account";
import { ApiError } from "../../api/client";
import { friendlyMessage } from "../../lib/errorMessages";
import { Modal } from "../Modal";
import { Button } from "../ui/button";
import { ConfirmIdentity } from "./ConfirmIdentity";

/** Only a user with a password gets here: the last method cannot be removed (FR-048, FR-087). */
export function UnlinkGoogleDialog({ onClose }: { onClose: () => void }) {
  const formId = useId();
  const unlink = useUnlinkGoogle();
  const [current, setCurrent] = useState("");
  const wrong = unlink.error instanceof ApiError ? unlink.error.fieldErrors?.currentPassword?.join(" ") : undefined;

  const send = (event: FormEvent) => {
    event.preventDefault();
    unlink.mutate(current, {
      onSuccess: () => {
        toast.success("Google was unlinked.");
        onClose();
      },
    });
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Unlink Google"
      description="You will sign in with your email and password."
      width="narrow"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId} variant="danger" disabled={!current || unlink.isPending}>
            Unlink Google
          </Button>
        </>
      }
    >
      <form id={formId} noValidate className="flex flex-col gap-4" onSubmit={send}>
        <ConfirmIdentity hasPassword value={current} onChange={setCurrent} error={wrong} />
      </form>
      {unlink.error && !wrong && (
        <p role="alert" className="text-body text-danger">
          {friendlyMessage(unlink.error, "unlink Google")}
        </p>
      )}
    </Modal>
  );
}
