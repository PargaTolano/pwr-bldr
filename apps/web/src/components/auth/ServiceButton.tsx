import { type ReactNode, useId } from "react";
import { Button } from "../ui/button";

interface Props {
  children: ReactNode;
  /** Why the button cannot be used; the button works when this is missing. */
  unavailable?: string;
  onClick?: () => void;
}

/**
 * A button for Google or text messages. When it cannot be used it stays reachable and says why
 * beside itself, for keyboard and touch too (FR-026).
 */
export function ServiceButton({ children, unavailable, onClick }: Props) {
  const reasonId = useId();
  return (
    <div className="flex flex-col gap-2">
      <Button
        variant="secondary"
        className="w-full aria-disabled:cursor-not-allowed aria-disabled:opacity-50"
        aria-disabled={unavailable ? true : undefined}
        aria-describedby={unavailable ? reasonId : undefined}
        onClick={unavailable ? undefined : onClick}
      >
        {children}
      </Button>
      {unavailable && (
        <p id={reasonId} className="text-body-sm text-text-muted">
          {unavailable}
        </p>
      )}
    </div>
  );
}
