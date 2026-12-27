import type { SecondStep as Step } from "@pwr-bldr/shared";
import { RadioGroup } from "radix-ui";
import { type FormEvent, useState } from "react";
import { useRequestRemoval, useSecondStepChallenge, useVerifySecondStep } from "../../api/auth";
import { ApiError } from "../../api/client";
import { friendlyMessage } from "../../lib/errorMessages";
import { PASSKEY_NOT_USED, PASSKEYS_UNSUPPORTED, passkeysSupported, signWithPasskey } from "../../lib/passkeys";
import { Field } from "../Field";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { CodeInput } from "./CodeInput";
import { RESEND_MS, ResendCountdown } from "./ResendCountdown";

const LABELS = { totp: "Authenticator app", sms: "Text message", webauthn: "Security key or passkey" };
const RECOVERY = "recovery";

/** The second step of signing in: at login, in a recovery and over a page being edited. */
export function SecondStep({ step, onDone }: { step: Step; onDone: () => void }) {
  const options = [
    ...step.methods.map((method, i) => {
      const before = step.methods.slice(0, i).filter((m) => m.type === method.type).length;
      return { value: method.id, label: before ? `${LABELS[method.type]} ${before + 1}` : LABELS[method.type] };
    }),
    ...(step.recoveryCodes ? [{ value: RECOVERY, label: "Recovery code" }] : []),
  ];
  const [chosen, setChosen] = useState(options[0]?.value ?? "");
  const removal = useRequestRemoval();
  const method = step.methods.find((m) => m.id === chosen);

  return (
    <div className="flex flex-col gap-4">
      {options.length > 1 && (
        <RadioGroup.Root aria-label="Second step" value={chosen} onValueChange={setChosen} className="flex flex-wrap gap-2">
          {options.map((option) => (
            <RadioGroup.Item
              key={option.value}
              value={option.value}
              className="min-h-8 rounded-full border border-border-color px-3 text-label text-text-muted outline-none focus-visible:ring-2 focus-visible:ring-focus data-[state=checked]:border-primary data-[state=checked]:bg-primary-subtle data-[state=checked]:text-primary [@media(pointer:coarse)]:min-h-11"
            >
              {option.label}
            </RadioGroup.Item>
          ))}
        </RadioGroup.Root>
      )}
      {/* A new method starts clean. */}
      <Proof key={chosen} method={method} phone={step.phone} onDone={onDone} />
      <div className="flex flex-col items-start gap-1">
        <p className="text-body-sm text-text-muted">Lost all your methods?</p>
        {removal.isSuccess ? (
          <p role="status" className="text-body text-text">
            Check your email to confirm. The link works once and expires after 1 hour.
          </p>
        ) : (
          <button
            type="button"
            disabled={removal.isPending}
            onClick={() => removal.mutate()}
            className="rounded-sm text-left text-label text-primary outline-none hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-50 [@media(pointer:coarse)]:py-3.5"
          >
            Remove two-factor by email. It takes 7 days.
          </button>
        )}
        {removal.error && (
          <p role="alert" className="text-body text-danger">
            {friendlyMessage(removal.error, "send the email")}
          </p>
        )}
      </div>
    </div>
  );
}

/** One method, or a recovery code when `method` is missing. */
function Proof({ method, phone, onDone }: { method?: Step["methods"][number]; phone: string | null; onDone: () => void }) {
  const challenge = useSecondStepChallenge();
  const verify = useVerifySecondStep();
  const [code, setCode] = useState("");
  const [problem, setProblem] = useState<string>();
  /** The text that is on its way. */
  const [sent, setSent] = useState<{ challengeId: string; until: number } | null>(null);
  const busy = challenge.isPending || verify.isPending;

  const fields = verify.error instanceof ApiError ? verify.error.fieldErrors : undefined;
  const fieldError = problem ?? fields?.code?.join(" ") ?? fields?.recoveryCode?.join(" ");
  const failure = challenge.error ?? (fields ? null : verify.error);

  const reset = () => {
    setProblem(undefined);
    challenge.reset();
    verify.reset();
  };
  const sendText = () => {
    reset();
    challenge.mutate(method!.id, {
      onSuccess: ({ challengeId }) => setSent({ challengeId, until: Date.now() + RESEND_MS }),
    });
  };
  const usePasskeyNow = () => {
    reset();
    challenge.mutate(method!.id, {
      onSuccess: async ({ challengeId, webauthn }) => {
        let credential: Record<string, unknown>;
        try {
          credential = await signWithPasskey(webauthn!);
        } catch {
          return setProblem(PASSKEY_NOT_USED);
        }
        verify.mutate({ methodId: method!.id, challengeId, credential }, { onSuccess: onDone });
      },
    });
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    reset();
    if (!method) {
      if (!code.trim()) return setProblem("Enter a recovery code.");
      return verify.mutate({ recoveryCode: code.trim() }, { onSuccess: onDone });
    }
    if (code.length !== 6) return setProblem("Enter the 6-digit code.");
    const send = (challengeId: string) =>
      verify.mutate({ methodId: method.id, challengeId, code }, { onSuccess: onDone });
    if (sent) return send(sent.challengeId);
    challenge.mutate(method.id, { onSuccess: ({ challengeId }) => send(challengeId) });
  };

  const alerts = (
    <>
      {failure && (
        <p role="alert" className="text-body text-danger">
          {friendlyMessage(failure, "check your second step")}
        </p>
      )}
    </>
  );

  if (method?.type === "webauthn") {
    if (!passkeysSupported()) return <p className="text-body">{PASSKEYS_UNSUPPORTED}</p>;
    return (
      <div className="flex flex-col gap-3">
        <Button className="w-full" disabled={busy} onClick={usePasskeyNow}>
          Use security key or passkey
        </Button>
        {fieldError && (
          <p role="alert" className="text-body text-danger">
            {fieldError}
          </p>
        )}
        {alerts}
      </div>
    );
  }
  if (method?.type === "sms" && !sent) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-body">{phone ? `We will text a code to ${phone}.` : "We will text you a code."}</p>
        <Button className="w-full" disabled={busy} onClick={sendText}>
          Send code
        </Button>
        {alerts}
      </div>
    );
  }
  return (
    <form noValidate className="flex flex-col gap-4" onSubmit={submit}>
      <Field label={method ? "Verification code" : "Recovery code"} error={fieldError}>
        {(props) =>
          method ? (
            <CodeInput {...props} value={code} onChange={setCode} />
          ) : (
            <Input {...props} autoComplete="off" spellCheck={false} value={code} onChange={(e) => setCode(e.target.value)} />
          )
        }
      </Field>
      {method?.type === "sms" && sent && (
        <div>
          <ResendCountdown
            until={sent.until}
            waiting="Resend code in"
            action="Resend code"
            onResend={sendText}
            disabled={busy}
          />
        </div>
      )}
      {alerts}
      <Button type="submit" className="w-full" disabled={busy}>
        Verify
      </Button>
    </form>
  );
}
