import { type FormEvent, useState } from "react";
import { useLocation } from "react-router";
import { AuthCard } from "../components/auth/AuthCard";
import { BackToSignIn, FOOTNOTE, NEUTRAL } from "../components/auth/recovery";
import { ResendCountdown } from "../components/auth/ResendCountdown";
import { Field } from "../components/Field";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { useRecoveryRequest } from "./useRecoveryRequest";

export function ForgotPassword() {
  // Arriving from "Use email instead", the request is already made.
  const arrived = useLocation().state as { to: string; until: number } | null;
  const [to, setTo] = useState(arrived?.to ?? "");
  const request = useRecoveryRequest(arrived);
  const send = (event: FormEvent) => {
    event.preventDefault();
    request.send(to, to.includes("@") ? "email" : "sms");
  };
  return (
    <AuthCard title="Reset your password" summary="Enter your email or phone number." footnote={FOOTNOTE}>
      <form noValidate className="flex flex-col gap-4" onSubmit={send}>
        <Field label="Email or phone number" error={request.error}>
          {(props) => <Input {...props} autoComplete="username" value={to} onChange={(e) => setTo(e.target.value)} />}
        </Field>
        <Button type="submit" className="w-full" disabled={request.isPending}>
          Send instructions
        </Button>
      </form>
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
      <BackToSignIn />
    </AuthCard>
  );
}
