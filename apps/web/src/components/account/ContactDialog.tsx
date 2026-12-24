import { type FormEvent, useId, useState } from "react";
import { toast } from "sonner";
import { useSendContactCode, useVerifyContact } from "../../api/account";
import { ApiError } from "../../api/client";
import { friendlyMessage } from "../../lib/errorMessages";
import { CodeInput } from "../auth/CodeInput";
import { RESEND_MS, ResendCountdown } from "../auth/ResendCountdown";
import { Field } from "../Field";
import { Modal } from "../Modal";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { ConfirmIdentity } from "./ConfirmIdentity";

interface Props {
  kind: "email" | "phone";
  title: string;
  description: string;
  field: { label: string; type: "email" | "tel"; autoComplete: string; placeholder?: string };
  /** The value to send, or what is wrong with what was typed. */
  check: (typed: string) => { value: string } | { problem: string };
  done: string;
  hasPassword: boolean;
  onClose: () => void;
}

const fieldError = (error: unknown, name: string) =>
  error instanceof ApiError ? error.fieldErrors?.[name]?.join(" ") : undefined;

/** A new email or phone number, then the code sent to it (FR-051, FR-052, FR-087). */
export function ContactDialog({ kind, title, description, field, check, done, hasPassword, onClose }: Props) {
  const formId = useId();
  const send = useSendContactCode(kind);
  const verify = useVerifyContact(kind);
  const [current, setCurrent] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [typed, setTyped] = useState("");
  const [problem, setProblem] = useState<string>();
  const [code, setCode] = useState("");
  /** Set once a code is on its way. */
  const [sent, setSent] = useState<{ value: string; until: number } | null>(null);

  const ask = (value: string) =>
    send.mutate(
      { value, currentPassword: hasPassword ? current : undefined },
      {
        onSuccess: () => {
          setSent({ value, until: Date.now() + RESEND_MS });
          setCode("");
          verify.reset();
        },
        onError: (error) => {
          if ((error as ApiError).code === "confirm_identity") setConfirmed(false);
        },
      },
    );

  const startOver = () => {
    setSent(null);
    setConfirmed(false);
    send.reset();
    verify.reset();
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    setProblem(undefined);
    if (!sent) {
      const checked = check(typed);
      if ("problem" in checked) return setProblem(checked.problem);
      return ask(checked.value);
    }
    if (code.length !== 6) return setProblem("Enter the 6-digit code.");
    verify.mutate(
      { value: sent.value, code },
      {
        onSuccess: () => {
          toast.success(done);
          onClose();
        },
      },
    );
  };

  // A Google confirmation works once, so another code needs another one.
  const resend = () => (hasPassword ? ask(sent!.value) : startOver());

  const wrongPassword = fieldError(send.error, "currentPassword");
  const valueError = problem ?? fieldError(send.error, kind);
  const codeError = problem ?? fieldError(verify.error, "code");
  // What no field explains. After the code is sent, `send` only fails on "Resend code".
  const unexplained = sent
    ? (send.error ?? (fieldError(verify.error, "code") ? null : verify.error))
    : wrongPassword || fieldError(send.error, kind)
      ? null
      : send.error;
  const ready = sent ? !verify.isPending : (hasPassword ? !!current : confirmed) && !!typed && !send.isPending;

  return (
    <Modal
      open
      onClose={onClose}
      title={title}
      description={sent ? `Enter the 6-digit code we sent to ${sent.value}.` : description}
      width="narrow"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" form={formId} disabled={!ready}>
            {sent ? "Verify" : "Send code"}
          </Button>
        </>
      }
    >
      <form id={formId} noValidate className="flex flex-col gap-4" onSubmit={submit}>
        {sent ? (
          <div key="code" className="flex flex-col items-start gap-2">
            <div className="w-full">
              <Field label="Verification code" error={codeError}>
                {(props) => <CodeInput {...props} data-autofocus autoFocus value={code} onChange={setCode} />}
              </Field>
            </div>
            <ResendCountdown
              until={sent.until}
              waiting="Resend code in"
              action="Resend code"
              onResend={resend}
              disabled={send.isPending}
            />
          </div>
        ) : (
          <div key="value" className="flex flex-col gap-4">
            {hasPassword ? (
              <ConfirmIdentity hasPassword value={current} onChange={setCurrent} error={wrongPassword} />
            ) : (
              <ConfirmIdentity
                hasPassword={false}
                action={kind}
                confirmed={confirmed}
                onConfirmed={() => {
                  send.reset();
                  setConfirmed(true);
                }}
              />
            )}
            <Field label={field.label} error={valueError}>
              {(props) => (
                <Input
                  {...props}
                  type={field.type}
                  autoComplete={field.autoComplete}
                  placeholder={field.placeholder}
                  value={typed}
                  onChange={(event) => setTyped(event.target.value)}
                />
              )}
            </Field>
          </div>
        )}
      </form>
      {unexplained && (
        <p role="alert" className="text-body text-danger">
          {friendlyMessage(unexplained, sent ? "check your code" : "send your code")}
        </p>
      )}
    </Modal>
  );
}
