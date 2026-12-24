import { type FormEvent, useId, useState } from "react";
import { useLinkGoogle } from "../../api/account";
import { ApiError } from "../../api/client";
import { friendlyMessage } from "../../lib/errorMessages";
import { Modal } from "../Modal";
import { Button } from "../ui/button";
import { ConfirmIdentity } from "./ConfirmIdentity";

/** Linking adds a way into the account, so it asks for the password first (FR-087). */
export function LinkGoogleDialog({ onClose }: { onClose: () => void }) {
  const formId = useId();
  const link = useLinkGoogle();
  const [current, setCurrent] = useState("");
  const wrong = link.error instanceof ApiError ? link.error.fieldErrors?.currentPassword?.join(" ") : undefined;

  const send = (event: FormEvent) => {
    event.preventDefault();
    link.mutate(current);
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Link Google"
      description="You will be able to sign in with that Google account."
      width="narrow"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId} disabled={!current || link.isPending || link.isSuccess}>
            Continue to Google
          </Button>
        </>
      }
    >
      <form id={formId} noValidate className="flex flex-col gap-4" onSubmit={send}>
        <ConfirmIdentity hasPassword value={current} onChange={setCurrent} error={wrong} />
      </form>
      {link.error && !wrong && (
        <p role="alert" className="text-body text-danger">
          {friendlyMessage(link.error, "link Google")}
        </p>
      )}
    </Modal>
  );
}
