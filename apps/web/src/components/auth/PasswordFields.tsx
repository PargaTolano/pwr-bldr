import { passwordRequirements } from "@pwr-bldr/shared";
import { type ComponentProps, useState } from "react";
import { cn } from "../../lib/cn";
import { Field } from "../Field";
import { Icon } from "../Icon";
import { Input } from "../ui/input";

/** One segment per length step; it informs only, the listed rules decide. */
const STEPS = [8, 12, 16, 20];
const WORDS = ["Too short", "Weak", "Good", "Strong", "Very strong"];

function Requirement({ label, met }: { label: string; met: boolean }) {
  return (
    <li className="flex items-center gap-2 text-body-sm text-text-muted">
      {met ? <Icon.Check className="text-primary" /> : <Icon.Circle />}
      {label}
      <span className="sr-only">{met ? ": met" : ": not met yet"}</span>
    </li>
  );
}

interface Props {
  /** The typed password, for the strength bar and the rules. */
  value: string;
  input: ComponentProps<"input">;
  error?: string;
  label?: string;
  /** The second field of the reset screens. */
  confirm?: { input: ComponentProps<"input">; error?: string };
  /** The hints in the empty fields of the reset screens. */
  placeholders?: boolean;
}

/** The new password fields of the reset frames (FR-035). */
export function PasswordFields({ value, input, error, label = "New password", confirm, placeholders }: Props) {
  const [shown, setShown] = useState(false);
  const steps = STEPS.filter((length) => [...value].length >= length).length;
  const rules = passwordRequirements(value);

  return (
    <>
      <div data-slot="new-password" className="flex flex-col gap-2">
        <Field label={label} error={error}>
          {(props) => (
            // One box as drawn, with the text and "Show" side by side inside it.
            <div
              className={cn(
                "flex h-9 items-center rounded-md border border-border-color bg-surface-sunken focus-within:border-2 focus-within:border-primary [@media(pointer:coarse)]:h-11",
                props["aria-invalid"] && "border-danger bg-danger-subtle",
              )}
            >
              <input
                {...props}
                {...input}
                type={shown ? "text" : "password"}
                autoComplete="new-password"
                placeholder={placeholders ? "Enter a new password" : undefined}
                className="h-full min-w-0 flex-1 bg-transparent px-3 text-body text-text caret-primary outline-none placeholder:text-text-muted"
              />
              <button
                type="button"
                aria-pressed={shown}
                aria-label={shown ? "Hide password" : "Show password"}
                onClick={() => setShown(!shown)}
                className="relative h-full rounded-md px-3 text-label text-primary outline-none focus-visible:ring-2 focus-visible:ring-focus [@media(pointer:coarse)]:after:absolute [@media(pointer:coarse)]:after:inset-x-0 [@media(pointer:coarse)]:after:-inset-y-0.5 [@media(pointer:coarse)]:after:content-['']"
              >
                {shown ? "Hide" : "Show"}
              </button>
            </div>
          )}
        </Field>
        {/* Drawn once something is typed. */}
        {value && (
          <div className="flex h-4 items-center gap-1">
            {STEPS.map((length, i) => (
              <span
                key={length}
                aria-hidden="true"
                className={cn("h-1 flex-1 rounded-xs", i < steps ? "bg-primary" : "bg-border-color")}
              />
            ))}
            <span className="pl-1 text-caption text-primary">{WORDS[steps]}</span>
          </div>
        )}
        <ul aria-label="Password requirements" className="flex flex-col gap-1">
          {rules
            .filter((rule) => rule.id !== "bytes" || !rule.met)
            .map((rule) => (
              <Requirement key={rule.id} label={rule.label} met={!!value && rule.met} />
            ))}
          {/* Known only after the form is sent: the check happens on the server. */}
          <Requirement label="Not found in known data breaches" met={false} />
        </ul>
      </div>
      {confirm && (
        <div data-slot="confirm-password" className="flex flex-col gap-2">
          <Field label="Confirm new password" error={confirm.error}>
            {(props) => (
              <Input {...props} {...confirm.input} type={shown ? "text" : "password"} autoComplete="new-password" placeholder={placeholders ? "Repeat new password" : undefined} className="text-text" />
            )}
          </Field>
        </div>
      )}
    </>
  );
}
