import { useEffect, useState } from "react";

const secondsUntil = (time: number) => Math.max(0, Math.ceil((time - Date.now()) / 1000));

/** How long a new code or link has to wait (FR-065). */
export const RESEND_MS = 60_000;

interface Props {
  /** When a new one may be asked for, on this browser's clock. */
  until: number;
  waiting: string;
  action: string;
  onResend: () => void;
  disabled?: boolean;
}

/** The countdown, then the button that sends again. */
export function ResendCountdown({ until, waiting, action, onResend, disabled }: Props) {
  const [, tick] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => tick((n) => n + 1), 1000);
    return () => clearInterval(timer);
  }, []);
  const left = secondsUntil(until);
  if (left > 0) {
    return (
      <p className="text-body-sm text-text-muted">
        {`${waiting} ${Math.floor(left / 60)}:${String(left % 60).padStart(2, "0")}`}
      </p>
    );
  }
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onResend}
      className="rounded-sm text-label text-primary outline-none hover:text-primary-hover focus-visible:ring-2 focus-visible:ring-focus disabled:opacity-50 [@media(pointer:coarse)]:py-3.5"
    >
      {action}
    </button>
  );
}
