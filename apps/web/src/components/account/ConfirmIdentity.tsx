import type { ConfirmAction } from "@pwr-bldr/shared";
import { useState } from "react";
import { useAuthConfig } from "../../api/auth";
import { googleProblem, NOT_CONFIGURED } from "../../lib/errorMessages";
import { googleUrl, useGooglePopup } from "../../lib/google";
import { ServiceButton } from "../auth/ServiceButton";
import { Field } from "../Field";
import { Icon } from "../Icon";
import { Input } from "../ui/input";

type Props =
  | { hasPassword: true; value: string; onChange: (value: string) => void; error?: string }
  | { hasPassword: false; action: ConfirmAction; confirmed: boolean; onConfirmed: () => void };

/** Before a sensitive change: the current password, or Google for a user without one (R11). */
export function ConfirmIdentity(props: Props) {
  if (!props.hasPassword) return <ConfirmWithGoogle {...props} />;
  return (
    <Field label="Current password" error={props.error}>
      {(field) => (
        <Input
          {...field}
          type="password"
          autoComplete="current-password"
          value={props.value}
          onChange={(event) => props.onChange(event.target.value)}
        />
      )}
    </Field>
  );
}

function ConfirmWithGoogle({ action, confirmed, onConfirmed }: Extract<Props, { hasPassword: false }>) {
  const config = useAuthConfig();
  const [problem, setProblem] = useState("");
  const open = useGooglePopup(({ error }) => (error ? setProblem(googleProblem(error)) : onConfirmed()));

  if (confirmed) {
    return (
      <p role="status" className="flex items-center gap-2 rounded-md bg-primary-subtle px-3 py-2 text-label text-primary">
        <Icon.Check />
        Confirmed with Google
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-2">
      <p className="text-body">Confirm it is you to continue.</p>
      <ServiceButton
        unavailable={config.data && !config.data.google ? NOT_CONFIGURED.google : undefined}
        onClick={() => {
          setProblem("");
          open(googleUrl({ purpose: "confirm", action, returnTo: "/account/security", popup: "1" }));
        }}
      >
        Confirm with Google
      </ServiceButton>
      {problem && (
        <p role="alert" className="text-body text-danger">
          {problem}
        </p>
      )}
    </div>
  );
}
