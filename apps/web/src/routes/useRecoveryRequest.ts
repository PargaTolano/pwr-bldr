import { parseContact } from "@pwr-bldr/shared";
import { useState } from "react";
import { useNavigate } from "react-router";
import { useRequestRecovery } from "../api/auth";
import { RESEND_MS } from "../components/auth/ResendCountdown";
import { friendlyMessage } from "../lib/errorMessages";

/** What the screen of a code by text is opened with. */
export interface CodeRequest {
  to: string;
  until: number;
}

/**
 * Asks for a link or a code. A link stays on the screen, with `sent` set; a code goes to its screen.
 */
export function useRecoveryRequest(arrived: CodeRequest | null = null) {
  const navigate = useNavigate();
  const request = useRequestRecovery();
  const [sent, setSent] = useState(arrived);
  const [invalid, setInvalid] = useState<string>();

  const send = (to: string, channel: "email" | "sms") => {
    const contact = parseContact(to);
    if (!contact) {
      setInvalid("Enter an email or a phone number with its country code, such as +1.");
      return;
    }
    setInvalid(undefined);
    const typed = "email" in contact ? contact.email : contact.phone;
    request.mutate(
      { to: typed, channel },
      {
        onSuccess: () => {
          const next = { to: typed, until: Date.now() + RESEND_MS };
          if (channel === "sms") void navigate("/reset-password/code", { state: next });
          else setSent(next);
        },
      },
    );
  };

  return {
    send,
    sent,
    isPending: request.isPending,
    error: invalid ?? (request.error ? friendlyMessage(request.error, "send the instructions") : undefined),
  };
}
