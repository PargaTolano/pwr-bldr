import { zodResolver } from "@hookform/resolvers/zod";
import { maskPhone } from "@pwr-bldr/shared";
import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { Navigate, useLocation, useNavigate } from "react-router";
import { useRecoverByCode, useRecoverPassword, useRequestRecovery, useSecondStep } from "../api/auth";
import { ApiError } from "../api/client";
import { AuthCard } from "../components/auth/AuthCard";
import { CodeInput } from "../components/auth/CodeInput";
import { PasswordFields } from "../components/auth/PasswordFields";
import { SecondStep } from "../components/auth/SecondStep";
import { BackToSignIn, FOOTNOTE, SIGNED_OUT_LINE } from "../components/auth/recovery";
import { RESEND_MS, ResendCountdown } from "../components/auth/ResendCountdown";
import { Field } from "../components/Field";
import { Button } from "../components/ui/button";
import { friendlyMessage } from "../lib/errorMessages";
import { resetForm, type ResetValues } from "./resetForm";
import type { CodeRequest } from "./useRecoveryRequest";

export function ResetPasswordCode() {
  const request = useLocation().state as CodeRequest | null;
  if (!request) return <Navigate to="/forgot-password" replace />;
  return <CodeForm {...request} />;
}

function CodeForm({ to, until: first }: CodeRequest) {
  const navigate = useNavigate();
  const save = useRecoverByCode();
  const again = useRequestRecovery();
  const recover = useRecoverPassword();
  /** The code was right, and the account asks for a second step before the password is stored. */
  const [held, setHeld] = useState(false);
  const step = useSecondStep(held);
  const [until, setUntil] = useState(first);
  const [code, setCode] = useState("");
  const [codeError, setCodeError] = useState<string>();
  const form = useForm<ResetValues>({ resolver: zodResolver(resetForm), defaultValues: { password: "", confirm: "" } });
  const { errors } = form.formState;
  const password = useWatch({ control: form.control, name: "password" });
  // Digits are shown only for a number the person typed: otherwise they would show the account.
  const where = to.includes("@") ? "the phone number on the account" : maskPhone(to);

  const send = form.handleSubmit((values) => {
    if (code.length !== 6) return setCodeError("Enter the 6-digit code.");
    setCodeError(undefined);
    save.mutate(
      { to, code, password: values.password },
      {
        onSuccess: () => void navigate("/reset-password/done", { replace: true }),
        onError: (error) => {
          if ((error as ApiError).code === "second_step_required") return setHeld(true);
          const fields = (error as ApiError).fieldErrors;
          if (fields?.code) setCodeError(fields.code.join(" "));
          if (fields?.password) form.setError("password", { message: fields.password.join(" ") });
        },
      },
    );
  });

  const resend = () =>
    again.mutate({ to, channel: "sms" }, { onSuccess: () => setUntil(Date.now() + RESEND_MS) });
  const useEmail = () =>
    again.mutate(
      { to, channel: "email" },
      { onSuccess: () => void navigate("/forgot-password", { state: { to, until: Date.now() + RESEND_MS } }) },
    );
  const failure = again.error ?? (save.error && !codeError && !errors.password ? save.error : null);

  // The code is used up: the password goes again on its own, over the recovery that stays open.
  const store = () =>
    recover.mutate(form.getValues("password"), {
      onSuccess: () => void navigate("/reset-password/done", { replace: true }),
    });

  if (held) {
    const problem = step.error ?? recover.error;
    return (
      <AuthCard title="Finish signing in" summary="Your account has a second step." footnote={FOOTNOTE}>
        {step.data && !recover.isPending && !recover.isError && <SecondStep step={step.data} onDone={store} />}
        {problem && (
          <p role="alert" className="text-body text-danger">
            {friendlyMessage(problem, "update your password")}
          </p>
        )}
        <BackToSignIn />
      </AuthCard>
    );
  }
  return (
    <AuthCard
      title="Reset your password"
      summary={`Enter the 6-digit code we texted to ${where}, then choose a new password.`}
      footnote={FOOTNOTE}
    >
      <form noValidate className="flex flex-col gap-5" onSubmit={send}>
        <div className="flex flex-col gap-4">
          <div data-slot="code-field" className="flex flex-col gap-2">
            <Field label="Verification code" error={codeError}>
              {(props) => <CodeInput {...props} value={code} onChange={setCode} />}
            </Field>
            <div className="flex items-center justify-between gap-2">
              <ResendCountdown
                until={until}
                waiting="Resend code in"
                action="Resend code"
                onResend={resend}
                disabled={again.isPending}
              />
              <button
                type="button"
                disabled={again.isPending}
                onClick={useEmail}
                className="rounded-sm text-label text-primary outline-none hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-focus [@media(pointer:coarse)]:py-3.5"
              >
                Use email instead
              </button>
            </div>
          </div>
          <PasswordFields
            placeholders
            value={password}
            input={form.register("password")}
            error={errors.password?.message}
            confirm={{ input: form.register("confirm"), error: errors.confirm?.message }}
          />
          <p className="text-body">{SIGNED_OUT_LINE}</p>
        </div>
        {failure && (
          <p role="alert" className="text-body text-danger">
            {friendlyMessage(failure, "update your password")}
          </p>
        )}
        <div data-slot="auth-actions" className="flex flex-col gap-2 [@media(pointer:coarse)]:gap-3">
          <Button type="submit" className="w-full" disabled={save.isPending}>
            Verify &amp; update password
          </Button>
          <BackToSignIn />
        </div>
      </form>
    </AuthCard>
  );
}
