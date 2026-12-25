import type { TwoFactorMethod, TwoFactorSetup, TwoFactorType } from "@pwr-bldr/shared";
import { type FormEvent, useId, useState } from "react";
import { toast } from "sonner";
import { useRemoveTwoFactor, useStartTwoFactor, useVerifyTwoFactor } from "../../api/account";
import { ApiError } from "../../api/client";
import { longDate } from "../../lib/dates";
import { friendlyMessage } from "../../lib/errorMessages";
import { createPasskey, PASSKEY_NOT_USED, PASSKEYS_UNSUPPORTED, passkeysSupported } from "../../lib/passkeys";
import { CodeInput } from "../auth/CodeInput";
import { RESEND_MS, ResendCountdown } from "../auth/ResendCountdown";
import { Field } from "../Field";
import { Modal } from "../Modal";
import { Button } from "../ui/button";
import { ConfirmIdentity } from "./ConfirmIdentity";

const SET_UP_TITLES: Record<TwoFactorType, string> = {
  totp: "Set up an authenticator app",
  sms: "Set up text messages",
  webauthn: "Set up a security key or passkey",
};

const METHOD_TITLES: Record<TwoFactorType, string> = {
  totp: "Authenticator app",
  sms: "Text message",
  webauthn: "Security key or passkey",
};

const fieldError = (error: unknown, name: string) =>
  error instanceof ApiError ? error.fieldErrors?.[name]?.join(" ") : undefined;

interface SetUpProps {
  type: TwoFactorType;
  /** No method yet: adding one signs the other devices out, which is said before (FR-088). */
  first: boolean;
  hasPassword: boolean;
  hasPhone: boolean;
  onAddPhone: () => void;
  /** The method is proven. The codes come with the first one. */
  onDone: (recoveryCodes?: string[]) => void;
  onClose: () => void;
}

/** Confirm identity, then prove that the method works (FR-057, FR-060). */
export function SetUpTwoFactorDialog({ type, first, hasPassword, hasPhone, onAddPhone, onDone, onClose }: SetUpProps) {
  const formId = useId();
  const start = useStartTwoFactor();
  const verify = useVerifyTwoFactor();
  const [current, setCurrent] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState<string>();
  const [setup, setSetup] = useState<TwoFactorSetup | null>(null);
  const [until, setUntil] = useState(0);

  const unsupported = type === "webauthn" && !passkeysSupported();
  const noPhone = type === "sms" && !hasPhone;

  const begin = () => {
    setProblem(undefined);
    verify.reset();
    start.mutate(
      { type, currentPassword: hasPassword ? current : undefined },
      {
        onSuccess: (next) => {
          setSetup(next);
          setCode("");
          setUntil(Date.now() + RESEND_MS);
        },
        onError: (error) => {
          if ((error as ApiError).code === "confirm_identity") setConfirmed(false);
        },
      },
    );
  };
  const prove = (proof: { code?: string; credential?: Record<string, unknown> }) =>
    verify.mutate(
      { methodId: setup!.methodId, challengeId: setup!.challengeId, ...proof },
      {
        onSuccess: ({ recoveryCodes }) => {
          toast.success(`${METHOD_TITLES[type]} added.`);
          onDone(recoveryCodes);
        },
      },
    );
  const passkeyNow = async () => {
    setProblem(undefined);
    verify.reset();
    let credential: Record<string, unknown>;
    try {
      credential = await createPasskey(setup!.webauthn!);
    } catch {
      return setProblem(PASSKEY_NOT_USED);
    }
    prove({ credential });
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    setProblem(undefined);
    if (!setup) return begin();
    if (code.length !== 6) return setProblem("Enter the 6-digit code.");
    prove({ code });
  };
  // A Google confirmation works once, so another text needs another one.
  const resend = () => {
    if (hasPassword) return begin();
    setSetup(null);
    setConfirmed(false);
  };

  const wrongPassword = fieldError(start.error, "currentPassword");
  const codeError = problem ?? fieldError(verify.error, "code");
  const failure = (wrongPassword ? null : start.error) ?? (fieldError(verify.error, "code") ? null : verify.error);

  let action = (
    <Button
      type="submit"
      form={formId}
      disabled={setup ? verify.isPending : !(hasPassword ? current : confirmed) || start.isPending || unsupported}
    >
      {setup ? "Verify" : "Continue"}
    </Button>
  );
  if (noPhone) action = <Button onClick={onAddPhone}>Add phone</Button>;
  else if (setup && type === "webauthn") {
    action = (
      <Button disabled={verify.isPending} onClick={() => void passkeyNow()}>
        Use security key or passkey
      </Button>
    );
  }

  return (
    <Modal
      open
      onClose={onClose}
      title={SET_UP_TITLES[type]}
      width="narrow"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          {action}
        </>
      }
    >
      {noPhone ? (
        <p className="text-body">Text messages need a confirmed phone number on your account.</p>
      ) : (
        <form id={formId} noValidate className="flex flex-col gap-4" onSubmit={submit}>
          {!setup && (
            <>
              {first && <p className="text-body">Your other devices will be signed out.</p>}
              {unsupported && <p className="text-body">{PASSKEYS_UNSUPPORTED}</p>}
              {hasPassword ? (
                <ConfirmIdentity hasPassword value={current} onChange={setCurrent} error={wrongPassword} />
              ) : (
                <ConfirmIdentity
                  hasPassword={false}
                  action="two-factor"
                  confirmed={confirmed}
                  onConfirmed={() => {
                    start.reset();
                    setConfirmed(true);
                  }}
                />
              )}
            </>
          )}
          {setup?.totp && (
            <div className="flex flex-col items-center gap-2">
              {/* Light around the code, so that a camera can read it on the dark theme. */}
              <img
                src={setup.totp.qr}
                alt="QR code for your authenticator app"
                className="size-44 rounded-md bg-text p-2"
              />
              <p className="text-body-sm text-text-muted">Scan it with your app, or type this key:</p>
              <p className="text-code break-all text-text">{setup.totp.secret}</p>
            </div>
          )}
          {setup && type !== "webauthn" && (
            <Field label="Verification code" error={codeError}>
              {(props) => <CodeInput {...props} data-autofocus autoFocus value={code} onChange={setCode} />}
            </Field>
          )}
          {setup && type === "sms" && (
            <div>
              <ResendCountdown
                until={until}
                waiting="Resend code in"
                action="Resend code"
                onResend={resend}
                disabled={start.isPending}
              />
            </div>
          )}
          {setup && type === "webauthn" && (
            <>
              <p className="text-body">Your browser will ask for your security key or passkey.</p>
              {codeError && (
                <p role="alert" className="text-body text-danger">
                  {codeError}
                </p>
              )}
            </>
          )}
        </form>
      )}
      {failure && (
        <p role="alert" className="text-body text-danger">
          {friendlyMessage(failure, "set up this method")}
        </p>
      )}
    </Modal>
  );
}

interface ManageProps {
  type: TwoFactorType;
  methods: TwoFactorMethod[];
  hasPassword: boolean;
  /** Missing when a second one of this type cannot be added. */
  onAdd?: () => void;
  onClose: () => void;
}

/** The methods of one type: remove one, or add another. */
export function ManageTwoFactorDialog({ type, methods, hasPassword, onAdd, onClose }: ManageProps) {
  const formId = useId();
  const remove = useRemoveTwoFactor();
  const [chosen, setChosen] = useState<TwoFactorMethod | null>(null);
  const [current, setCurrent] = useState("");
  const [confirmed, setConfirmed] = useState(false);
  const wrong = fieldError(remove.error, "currentPassword");

  const send = (event: FormEvent) => {
    event.preventDefault();
    remove.mutate(
      { methodId: chosen!.id, currentPassword: hasPassword ? current : undefined },
      {
        onSuccess: () => {
          toast.success(`${chosen!.name} removed.`);
          onClose();
        },
        onError: (error) => {
          if ((error as ApiError).code === "confirm_identity") setConfirmed(false);
        },
      },
    );
  };

  return (
    <Modal
      open
      onClose={onClose}
      title={METHOD_TITLES[type]}
      width="narrow"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          {chosen ? (
            <Button
              type="submit"
              form={formId}
              variant="danger"
              disabled={!(hasPassword ? current : confirmed) || remove.isPending}
            >
              Remove method
            </Button>
          ) : (
            onAdd && <Button onClick={onAdd}>Add another</Button>
          )}
        </>
      }
    >
      {chosen ? (
        <form id={formId} noValidate className="flex flex-col gap-4" onSubmit={send}>
          <p className="text-body">
            Remove {chosen.name}? {methods.length === 1 && "It will no longer be asked for when you sign in."}
          </p>
          {hasPassword ? (
            <ConfirmIdentity hasPassword value={current} onChange={setCurrent} error={wrong} />
          ) : (
            <ConfirmIdentity
              hasPassword={false}
              action="two-factor"
              confirmed={confirmed}
              onConfirmed={() => setConfirmed(true)}
            />
          )}
        </form>
      ) : (
        <ul className="flex flex-col gap-2">
          {methods.map((method) => (
            <li key={method.id} className="flex items-center gap-3 rounded-md border border-border-color px-3 py-2">
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="text-body-strong text-text">{method.name}</span>
                <span className="text-body-sm text-text-muted">Added {longDate(method.createdAt)}</span>
              </span>
              <Button variant="danger" aria-label={`Remove ${method.name}`} onClick={() => setChosen(method)}>
                Remove
              </Button>
            </li>
          ))}
        </ul>
      )}
      {remove.error && !wrong && (
        <p role="alert" className="text-body text-danger">
          {friendlyMessage(remove.error, "remove this method")}
        </p>
      )}
    </Modal>
  );
}
