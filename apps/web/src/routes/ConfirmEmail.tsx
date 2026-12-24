import { useEffect, useState } from "react";
import { Link, Navigate, useSearchParams } from "react-router";
import { useConfirmEmail } from "../api/auth";
import { ApiError } from "../api/client";
import { AuthCard } from "../components/auth/AuthCard";
import { ResendConfirmation } from "../components/auth/ResendConfirmation";
import { linkClass } from "../components/AuthPage";
import { Field } from "../components/Field";
import { Input } from "../components/ui/input";
import { friendlyMessage } from "../lib/errorMessages";

export function ConfirmEmail() {
  const [params, setParams] = useSearchParams();
  // Kept here so the token can leave the address bar and the history at once.
  const [token] = useState(() => params.get("token"));
  const [email, setEmail] = useState("");
  const confirm = useConfirmEmail(token);

  useEffect(() => {
    if (params.has("token")) setParams({}, { replace: true });
  }, [params, setParams]);

  if (confirm.data) return <Navigate to="/programs" replace />;
  const expired = !token || (confirm.error instanceof ApiError && confirm.error.code === "link_expired");
  if (!expired) {
    return (
      <AuthCard title="Confirming your email">
        {confirm.error ? (
          <p role="alert" className="text-body text-danger">
            {friendlyMessage(confirm.error, "confirm your email")}
          </p>
        ) : (
          <p role="status" className="text-body text-text-muted">
            One moment…
          </p>
        )}
      </AuthCard>
    );
  }
  return (
    <AuthCard title="This link has expired" summary="Enter your email and we will send you a new one.">
      <Field label="Email">
        {(props) => <Input {...props} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />}
      </Field>
      <ResendConfirmation email={email.trim()} />
      <p className="text-body-sm">
        <Link className={linkClass} to="/login">
          Back to sign in
        </Link>
      </p>
    </AuthCard>
  );
}
