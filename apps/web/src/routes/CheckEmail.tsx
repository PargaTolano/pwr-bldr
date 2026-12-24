import { useState } from "react";
import { Link, useLocation } from "react-router";
import type { PendingRegistration } from "../api/auth";
import { AuthCard } from "../components/auth/AuthCard";
import { ResendConfirmation } from "../components/auth/ResendConfirmation";
import { linkClass } from "../components/AuthPage";
import { Field } from "../components/Field";
import { Input } from "../components/ui/input";

export function CheckEmail() {
  const pending = useLocation().state as PendingRegistration | null;
  // Opened again without what was typed: ask for the email.
  const [email, setEmail] = useState(pending?.email ?? "");
  return (
    <AuthCard
      title="Check your email"
      summary={
        pending
          ? `We sent a link to ${pending.email}. Open it to finish creating your account.`
          : "Open the link we sent you to finish creating your account."
      }
    >
      {!pending && (
        <Field label="Email">
          {(props) => <Input {...props} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />}
        </Field>
      )}
      <ResendConfirmation email={email.trim()} resendAt={pending?.resendAt} />
      <p className="text-body-sm">
        <Link className={linkClass} to="/login">
          Back to sign in
        </Link>
      </p>
    </AuthCard>
  );
}
