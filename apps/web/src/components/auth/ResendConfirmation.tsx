import { useEffect, useState } from "react";
import { useResendConfirmation } from "../../api/auth";
import { friendlyMessage } from "../../lib/errorMessages";
import { Button } from "../ui/button";

const secondsUntil = (time: number) => Math.max(0, Math.ceil((time - Date.now()) / 1000));

/** Sends a new confirmation link, once a minute (FR-031). */
export function ResendConfirmation({ email, resendAt }: { email: string; resendAt?: string }) {
  const resend = useResendConfirmation();
  const [until, setUntil] = useState(() => (resendAt ? Date.parse(resendAt) : 0));
  const [left, setLeft] = useState(() => secondsUntil(until));

  useEffect(() => {
    setLeft(secondsUntil(until));
    const timer = setInterval(() => setLeft(secondsUntil(until)), 1000);
    return () => clearInterval(timer);
  }, [until]);

  return (
    <div className="flex flex-col gap-2">
      <Button
        variant="secondary"
        className="w-full"
        disabled={!email || left > 0 || resend.isPending}
        onClick={() => resend.mutate(email, { onSuccess: () => setUntil(Date.now() + 60_000) })}
      >
        Send a new link
      </Button>
      <p role="status" className="text-body-sm text-text-muted">
        {left > 0 ? `You can send another in ${left} s.` : ""}
      </p>
      {resend.error && (
        <p role="alert" className="text-body text-danger">
          {friendlyMessage(resend.error, "send the link")}
        </p>
      )}
    </div>
  );
}
