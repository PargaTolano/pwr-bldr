import { type FormEvent, useId, useState } from "react";
import { toast } from "sonner";
import { useNewRecoveryCodes } from "../../api/account";
import { ApiError } from "../../api/client";
import { friendlyMessage } from "../../lib/errorMessages";
import { Modal } from "../Modal";
import { Button } from "../ui/button";
import { ConfirmIdentity } from "./ConfirmIdentity";

/** The codes, the only time they can be read (FR-058). */
export function SaveCodesDialog({ codes, onClose }: { codes: string[]; onClose: () => void }) {
  const text = codes.join("\n");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      toast.success("Recovery codes copied.");
    } catch {
      toast.error("We could not copy the codes. Download them instead.");
    }
  };
  const download = () => {
    const url = URL.createObjectURL(new Blob([`${text}\n`], { type: "text/plain" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "pwr-bldr-recovery-codes.txt";
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Save your recovery codes"
      description="Each code signs you in once if you lose your other methods. They are shown only now."
      width="narrow"
      footer={<Button onClick={onClose}>I saved them</Button>}
    >
      <ul className="grid grid-cols-2 gap-2 rounded-md border border-border-color bg-surface-sunken p-3 text-code text-text">
        {codes.map((code) => (
          <li key={code} className="break-all">
            {code}
          </li>
        ))}
      </ul>
      <div className="flex gap-2">
        <Button variant="secondary" onClick={() => void copy()}>
          Copy
        </Button>
        <Button variant="secondary" onClick={download}>
          Download
        </Button>
      </div>
    </Modal>
  );
}

interface Props {
  left: number;
  hasPassword: boolean;
  onCreated: (codes: string[]) => void;
  onClose: () => void;
}

/** "View codes": how many are left, and new ones. The codes themselves cannot be read again. */
export function RecoveryCodesDialog({ left, hasPassword, onCreated, onClose }: Props) {
  const formId = useId();
  const create = useNewRecoveryCodes();
  const [current, setCurrent] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const wrong = create.error instanceof ApiError ? create.error.fieldErrors?.currentPassword?.join(" ") : undefined;

  const send = (event: FormEvent) => {
    event.preventDefault();
    create.mutate(hasPassword ? current : undefined, {
      onSuccess: ({ recoveryCodes }) => onCreated(recoveryCodes),
      onError: (error) => {
        if ((error as ApiError).code === "confirm_identity") setConfirmed(false);
      },
    });
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Recovery codes"
      description={`${left} of 10 single-use codes left. They were shown when they were created.`}
      width="narrow"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId} disabled={!(hasPassword ? current : confirmed) || create.isPending}>
            Create new codes
          </Button>
        </>
      }
    >
      <p className="text-body">New codes replace the ones you have, which stop working.</p>
      <form id={formId} noValidate className="flex flex-col gap-4" onSubmit={send}>
        {hasPassword ? (
          <ConfirmIdentity hasPassword value={current} onChange={setCurrent} error={wrong} />
        ) : (
          <ConfirmIdentity
            hasPassword={false}
            action="recovery-codes"
            confirmed={confirmed}
            onConfirmed={() => setConfirmed(true)}
          />
        )}
      </form>
      {create.error && !wrong && (
        <p role="alert" className="text-body text-danger">
          {friendlyMessage(create.error, "create new codes")}
        </p>
      )}
    </Modal>
  );
}
