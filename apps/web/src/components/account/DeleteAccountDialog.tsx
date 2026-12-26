import { type FormEvent, useId, useState } from "react";
import { toast } from "sonner";
import { useDeleteAccount, useSecurity } from "../../api/account";
import { ApiError } from "../../api/client";
import { friendlyMessage } from "../../lib/errorMessages";
import { Modal } from "../Modal";
import { Button } from "../ui/button";
import { Skeleton, SkeletonRegion } from "../ui/skeleton";
import { ConfirmIdentity } from "./ConfirmIdentity";

/**
 * Closes the account (FR-070). The danger zone does not wait for the settings, so this reads them
 * itself to know how the person confirms who they are.
 */
export function DeleteAccountDialog({ onClose }: { onClose: () => void }) {
  const formId = useId();
  const security = useSecurity();
  const remove = useDeleteAccount();
  const [current, setCurrent] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const hasPassword = security.data?.methods.email.set;
  const wrong = remove.error instanceof ApiError ? remove.error.fieldErrors?.currentPassword?.join(" ") : undefined;

  const send = (event: FormEvent) => {
    event.preventDefault();
    remove.mutate(hasPassword ? current : undefined, {
      onSuccess: () => toast.success("Your account was deleted."),
      onError: (error) => {
        // A confirmation lasts 5 minutes: ask again when it ran out.
        if ((error as ApiError).code === "confirm_identity") setConfirmed(false);
      },
    });
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Delete account"
      description="You cannot undo this, or recover the account later."
      width="narrow"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            form={formId}
            variant="danger"
            disabled={!(hasPassword ? current : confirmed) || remove.isPending}
          >
            Delete account
          </Button>
        </>
      }
    >
      <ul className="flex list-disc flex-col gap-1 pl-5 text-body">
        <li>You are signed out on every device and cannot log in again.</li>
        <li>Your email, phone number and handle cannot be used for a new account.</li>
        <li>Your trainees keep their programs. If you have a coach, they can still view the ones they gave you.</li>
        <li>People you shared other programs with keep their access.</li>
      </ul>
      {security.isPending && (
        <SkeletonRegion>
          <Skeleton className="h-14" />
        </SkeletonRegion>
      )}
      {security.isError && (
        <p role="alert" className="text-body text-danger">
          {friendlyMessage(security.error, "load your security settings")}
        </p>
      )}
      {security.data && (
        <form id={formId} noValidate className="flex flex-col gap-4" onSubmit={send}>
          {hasPassword ? (
            <ConfirmIdentity hasPassword value={current} onChange={setCurrent} error={wrong} />
          ) : (
            <ConfirmIdentity
              hasPassword={false}
              action="delete-account"
              confirmed={confirmed}
              onConfirmed={() => setConfirmed(true)}
            />
          )}
        </form>
      )}
      {remove.error && !wrong && (
        <p role="alert" className="text-body text-danger">
          {friendlyMessage(remove.error, "delete your account")}
        </p>
      )}
    </Modal>
  );
}
