import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { useNavigate, useSearchParams } from "react-router";
import { useRecoverPassword, useRecovery } from "../api/auth";
import { ApiError } from "../api/client";
import { AuthCard } from "../components/auth/AuthCard";
import { SecondStep } from "../components/auth/SecondStep";
import { PasswordFields } from "../components/auth/PasswordFields";
import { BackToSignIn, FOOTNOTE, NEUTRAL, SIGNED_OUT_LINE } from "../components/auth/recovery";
import { ResendCountdown } from "../components/auth/ResendCountdown";
import { Field } from "../components/Field";
import { Icon } from "../components/Icon";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { friendlyMessage } from "../lib/errorMessages";
import { resetForm, type ResetValues } from "./resetForm";
import { useRecoveryRequest } from "./useRecoveryRequest";

/** "Set a new password", opened from the emailed link. */
export function ResetPassword() {
  const [params, setParams] = useSearchParams();
  // Kept here so the token can leave the address bar and the history at once.
  const [token] = useState(() => params.get("token"));
  const recovery = useRecovery(token);
  // Kept here: reading the recovery again would use the link a second time.
  const [passed, setPassed] = useState(false);

  useEffect(() => {
    if (params.has("token")) setParams({}, { replace: true });
  }, [params, setParams]);

  if (recovery.data?.secondStep && !passed) {
    // Before the new password (FR-067).
    return (
      <AuthCard title="Finish signing in" summary="Your account has a second step." footnote={FOOTNOTE}>
        <SecondStep step={recovery.data.secondStep} onDone={() => setPassed(true)} />
        <BackToSignIn />
      </AuthCard>
    );
  }
  if (recovery.data) return <NewPassword {...recovery.data} />;
  if (recovery.error instanceof ApiError && recovery.error.code === "link_expired") return <Expired />;
  return (
    <AuthCard title="Set a new password">
      {recovery.error ? (
        <p role="alert" className="text-body text-danger">
          {friendlyMessage(recovery.error, "open the link")}
        </p>
      ) : (
        <p role="status" className="text-body text-text-muted">
          One moment…
        </p>
      )}
    </AuthCard>
  );
}

function NewPassword({ email, expiresAt }: { email: string; expiresAt: string }) {
  const navigate = useNavigate();
  const save = useRecoverPassword();
  const form = useForm<ResetValues>({ resolver: zodResolver(resetForm), defaultValues: { password: "", confirm: "" } });
  const { errors } = form.formState;
  const password = useWatch({ control: form.control, name: "password" });
  const minutes = Math.max(1, Math.ceil((Date.parse(expiresAt) - Date.now()) / 60_000));

  const send = form.handleSubmit((values) =>
    save.mutate(values.password, {
      onSuccess: () => void navigate("/reset-password/done", { replace: true }),
      onError: (error) => {
        const messages = (error as ApiError).fieldErrors?.password;
        if (messages) form.setError("password", { message: messages.join(" ") });
      },
    }),
  );

  // The link can run out while the form is open.
  if (save.error instanceof ApiError && save.error.code === "link_expired") return <Expired />;
  return (
    <AuthCard
      title="Set a new password"
      summary={`Choose a new password for ${email}. You'll stay signed in on this device.`}
      footnote={FOOTNOTE}
    >
      <div data-slot="auth-notice" className="flex items-center gap-2 rounded-md bg-primary-subtle px-3 py-2 text-label text-primary">
        <Icon.Check />
        Recovery link verified · expires in {minutes} min
      </div>
      <form noValidate className="flex flex-col gap-5" onSubmit={send}>
        <div className="flex flex-col gap-4">
          <PasswordFields
            placeholders
            value={password}
            input={form.register("password")}
            error={errors.password?.message}
            confirm={{ input: form.register("confirm"), error: errors.confirm?.message }}
          />
          <p className="text-body">{SIGNED_OUT_LINE}</p>
        </div>
        {save.error && !errors.password && (
          <p role="alert" className="text-body text-danger">
            {friendlyMessage(save.error, "update your password")}
          </p>
        )}
        <div data-slot="auth-actions" className="flex flex-col gap-2 [@media(pointer:coarse)]:gap-3">
          <Button type="submit" className="w-full" disabled={save.isPending}>
            Update password
          </Button>
          <BackToSignIn />
        </div>
      </form>
    </AuthCard>
  );
}

function Expired() {
  const [to, setTo] = useState("");
  const request = useRecoveryRequest();
  return (
    <AuthCard
      tag="Link expired"
      title="This link has expired"
      summary="Recovery links and codes work once and expire after 1 hour. Request a new one below."
    >
      <Field label="Email or phone number" error={request.error}>
        {(props) => <Input {...props} autoComplete="username" value={to} onChange={(e) => setTo(e.target.value)} />}
      </Field>
      <div data-slot="auth-actions" className="flex flex-col gap-2 [@media(pointer:coarse)]:gap-3">
        <Button className="w-full" disabled={request.isPending} onClick={() => request.send(to, "email")}>
          <Icon.Mail />
          Email me a new link
        </Button>
        <Button variant="secondary" className="w-full" disabled={request.isPending} onClick={() => request.send(to, "sms")}>
          <Icon.Phone />
          Text me a code instead
        </Button>
        <BackToSignIn />
      </div>
      {request.sent && (
        <div className="flex flex-col gap-2">
          <p role="status" className="text-body text-text-muted">
            {NEUTRAL}
          </p>
          <ResendCountdown
            until={request.sent.until}
            waiting="Send again in"
            action="Send again"
            onResend={() => request.send(request.sent!.to, "email")}
          />
        </div>
      )}
    </AuthCard>
  );
}
