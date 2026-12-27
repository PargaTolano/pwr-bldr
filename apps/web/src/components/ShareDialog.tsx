import { zodResolver } from "@hookform/resolvers/zod";
import { shareInput, type ShareLevel, type ShareSummary } from "@pwr-bldr/shared";
import { useId, useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { ApiError } from "../api/client";
import { useRevokeShare, useShare, useShares } from "../api/shares";
import { friendlyMessage } from "../lib/errorMessages";
import { ConfirmDialog } from "./ConfirmDialog";
import { Field } from "./Field";
import { Modal } from "./Modal";
import { Button } from "./ui/button";
import { Input } from "./ui/input";
import { NativeSelect } from "./ui/native-select";

export const LEVEL_LABELS: Record<ShareLevel, string> = {
  FULL: "Full permissions",
  VIEW_COPY: "View and copy only",
  TRAINEE: "Trainee (coach this person)",
};

export const LEVEL_HINTS: Record<ShareLevel, string> = {
  FULL: "They can view and edit this program, but not share or delete it.",
  VIEW_COPY: "They can view this program. They can copy it only while it is public.",
  TRAINEE: "A separate copy is made for them. You coach it; they record their results.",
};

interface Props {
  programId: string;
  /** Called when revoking a trainee share moved this program to the trainee. */
  onOwnershipLost: () => void;
  onClose: () => void;
}

export function ShareDialog({ programId, onOwnershipLost, onClose }: Props) {
  const shares = useShares(programId);
  const share = useShare(programId);
  const revoke = useRevokeShare(programId);
  const [revoking, setRevoking] = useState<ShareSummary | null>(null);
  const form = useForm({
    resolver: zodResolver(shareInput),
    defaultValues: { email: "", level: "FULL" as ShareLevel },
  });
  const level = form.watch("level");
  const formId = useId();

  const submit = form.handleSubmit((input) =>
    share.mutate(input, {
      onSuccess: (result) => {
        toast.success(
          result.coachedCopyId
            ? `Coaching copy created for ${input.email}.`
            : `Shared with ${input.email}.`,
        );
        form.reset({ email: "", level: input.level });
      },
      onError: (error) => {
        const message = error instanceof ApiError ? error.fieldErrors?.email?.[0] : undefined;
        if (message) form.setError("email", { message });
        else toast.error(friendlyMessage(error, "share the program"));
      },
    }),
  );

  const confirmRevoke = () => {
    const target = revoking;
    setRevoking(null);
    if (!target) return;
    revoke.mutate(target.id, {
      onSuccess: (result) => {
        if (result?.newOwnerEmail) {
          toast.success(`Coaching ended. ${result.newOwnerEmail} now owns this program.`);
          onOwnershipLost();
        } else toast.success(`${target.recipientEmail} no longer has access.`);
      },
      onError: (error) => {
        toast.error(friendlyMessage(error, "revoke the share"));
        // The trainee ended coaching first, so this copy is no longer the coach's.
        if (error instanceof ApiError && error.code === "COACHING_ENDED") onOwnershipLost();
      },
    });
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Share program"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId} disabled={share.isPending}>
            Share
          </Button>
        </>
      }
    >
      <form id={formId} noValidate className="flex flex-col gap-4" onSubmit={submit}>
        <Field label="Email" error={form.formState.errors.email?.message}>
          {(props) => <Input type="email" autoComplete="off" {...props} {...form.register("email")} />}
        </Field>
        <Field label="Permission">
          {(props) => (
            <NativeSelect {...props} className="w-full" {...form.register("level")}>
              {(Object.keys(LEVEL_LABELS) as ShareLevel[]).map((value) => (
                <option key={value} value={value}>
                  {LEVEL_LABELS[value]}
                </option>
              ))}
            </NativeSelect>
          )}
        </Field>
        <p className="text-body text-text-muted">{LEVEL_HINTS[level]}</p>
      </form>

      <section aria-label="Current shares" className="flex flex-col gap-2">
        <h3 className="text-h3 text-text">Shared with</h3>
        {shares.isError && (
          <p role="alert" className="text-body text-danger">
            {friendlyMessage(shares.error, "load the shares")}
          </p>
        )}
        {shares.data?.length === 0 && (
          <p className="text-body text-text-muted">Nobody yet.</p>
        )}
        <ul className="flex flex-col gap-1">
          {shares.data?.map((item) => (
            <li key={item.id} className="flex items-center justify-between gap-2 text-body">
              <span className="min-w-0 wrap-anywhere">
                {item.recipientEmail} · {LEVEL_LABELS[item.level]}
              </span>
              <Button
                variant="ghost"
                aria-label={`Revoke ${item.recipientEmail}`}
                onClick={() => setRevoking(item)}
              >
                Revoke
              </Button>
            </li>
          ))}
        </ul>
      </section>

      <ConfirmDialog
        open={revoking !== null}
        title={revoking?.level === "TRAINEE" ? "End coaching?" : "Revoke access?"}
        description={
          revoking?.level === "TRAINEE"
            ? `${revoking.recipientEmail} becomes the owner of this copy and you lose access to it. They can edit and copy it, even though it is private. Unsaved edits are lost.`
            : `${revoking?.recipientEmail} will no longer be able to open this program. Copies they made stay theirs.`
        }
        confirmLabel={revoking?.level === "TRAINEE" ? "End coaching" : "Revoke"}
        narrow={revoking?.level === "TRAINEE"}
        onCancel={() => setRevoking(null)}
        onConfirm={confirmRevoke}
      />
    </Modal>
  );
}
