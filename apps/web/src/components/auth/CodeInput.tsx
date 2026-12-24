import { type ComponentProps, useState } from "react";
import { cn } from "../../lib/cn";

const LENGTH = 6;

interface Props extends Omit<ComponentProps<"input">, "value" | "onChange"> {
  value: string;
  onChange: (value: string) => void;
}

/** One input drawn as 6 boxes, so that paste and autofill work (contracts/ui.md). */
export function CodeInput({ value, onChange, className, ...props }: Props) {
  const [focused, setFocused] = useState(false);
  const invalid = props["aria-invalid"] === true;
  const active = focused ? Math.min(value.length, LENGTH - 1) : -1;
  return (
    <div className={cn("relative flex gap-2", className)}>
      {Array.from({ length: LENGTH }, (_, i) => (
        <span
          key={i}
          aria-hidden="true"
          className={cn(
            "flex h-12 min-w-0 flex-1 items-center justify-center rounded-md border border-border-color bg-surface-sunken text-code-lg text-text",
            i === active && "border-2 border-primary",
            invalid && "border-danger bg-danger-subtle",
          )}
        >
          {value[i] ?? (i === active && <span className="text-primary">|</span>)}
        </span>
      ))}
      <input
        {...props}
        value={value}
        // Spaces and dashes of a pasted code are dropped.
        onChange={(e) => onChange(e.target.value.replace(/\D/g, "").slice(0, LENGTH))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        inputMode="numeric"
        autoComplete="one-time-code"
        className="absolute inset-0 w-full cursor-text opacity-0"
      />
    </div>
  );
}
