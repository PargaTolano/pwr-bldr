import { zodResolver } from "@hookform/resolvers/zod";
import { type ReactNode, useId } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { useChangePassword } from "../../api/account";
import { ApiError } from "../../api/client";
import { friendlyMessage } from "../../lib/errorMessages";
import { resetForm, type ResetValues } from "../../routes/resetForm";
import { PasswordFields } from "../auth/PasswordFields";
import { SIGNED_OUT_LINE } from "../auth/recovery";
import { Modal } from "../Modal";
import { Button } from "../ui/button";

interface Props {
  title: string;
  /** The submit button, when it differs from the title. */
  action?: string;
  done: string;
  onClose: () => void;
  /** The identity confirmation above the new password. */
  confirmation: (error?: ApiError) => ReactNode;
  currentPassword?: string;
  ready: boolean;
  onRefused?: () => void;
}

/** The new password and its confirmation, for changing a password and for setting a first one. */
export function PasswordDialog({ title, action = title, done, onClose, confirmation, currentPassword, ready, onRefused }: Props) {
  const formId = useId();
  const save = useChangePassword();
  const form = useForm<ResetValues>({ resolver: zodResolver(resetForm), defaultValues: { password: "", confirm: "" } });
  const { errors } = form.formState;
  const password = useWatch({ control: form.control, name: "password" });
  const error = save.error instanceof ApiError ? save.error : undefined;

  const send = form.handleSubmit(({ password }) =>
    save.mutate(
      { password, currentPassword },
      {
        onSuccess: () => {
          toast.success(done);
          onClose();
        },
        onError: (failure) => {
          const { code, fieldErrors } = failure as ApiError;
          if (fieldErrors?.password) form.setError("password", { message: fieldErrors.password.join(" ") });
          if (code === "confirm_identity") onRefused?.();
        },
      },
    ),
  );

  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      description={SIGNED_OUT_LINE}
      width="narrow"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId} disabled={!ready || save.isPending}>
            {action}
          </Button>
        </>
      }
    >
      {confirmation(error)}
      <form id={formId} noValidate className="flex flex-col gap-4" onSubmit={send}>
        <PasswordFields
          value={password}
          input={form.register("password")}
          error={errors.password?.message}
          confirm={{ input: form.register("confirm"), error: errors.confirm?.message }}
        />
      </form>
      {save.error && !error?.fieldErrors && (
        <p role="alert" className="text-body text-danger">
          {friendlyMessage(save.error, "save your password")}
        </p>
      )}
    </Modal>
  );
}
