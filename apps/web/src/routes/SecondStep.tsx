import { useQueryClient } from "@tanstack/react-query";
import { useCallback, useEffect } from "react";
import { Navigate, useLocation, useNavigate } from "react-router";
import { useLogout, useSecondStep, useSignedInAgain } from "../api/auth";
import { ApiError } from "../api/client";
import { AuthCard } from "../components/auth/AuthCard";
import { SecondStep as SecondStepForm } from "../components/auth/SecondStep";
import { Button } from "../components/ui/button";
import { friendlyMessage } from "../lib/errorMessages";
import { useNext, withNext } from "../lib/next";

/** The second step on its own screen, after a password or a Google sign-in. */
export function SecondStep() {
  const step = useSecondStep();
  const again = useSignedInAgain();
  const logout = useLogout();
  const client = useQueryClient();
  const navigate = useNavigate();
  const next = useNext();
  const from = (useLocation().state as { from?: string } | null)?.from ?? next ?? "/programs";

  const { mutate } = again;
  const finish = useCallback(
    () =>
      mutate(undefined, {
        onSuccess: () => {
          // It may hold the refusal that led here.
          client.removeQueries({ queryKey: ["security"] });
          void navigate(from, { replace: true });
        },
      }),
    [client, from, mutate, navigate],
  );
  // Nothing left to do: two-factor was removed meanwhile, or the session is complete.
  const done = step.data?.methods.length === 0;
  useEffect(() => {
    if (done) finish();
  }, [done, finish]);

  if (step.error instanceof ApiError && step.error.status === 401) return <Navigate to={withNext("/login", next)} replace />;
  return (
    <AuthCard title="Finish signing in" summary="Your account has a second step.">
      {step.data && !done && <SecondStepForm step={step.data} onDone={finish} />}
      {step.isPending && (
        <p role="status" className="text-body text-text-muted">
          One moment…
        </p>
      )}
      {(step.error || again.error) && (
        <p role="alert" className="text-body text-danger">
          {friendlyMessage(step.error ?? again.error, "log in")}
        </p>
      )}
      <Button
        variant="ghost"
        className="w-full"
        onClick={() => logout.mutate(undefined, { onSettled: () => void navigate(withNext("/login", next)) })}
      >
        Back to sign in
      </Button>
    </AuthCard>
  );
}
