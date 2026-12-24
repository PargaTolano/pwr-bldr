import { email } from "@pwr-bldr/shared";
import { ContactDialog } from "./ContactDialog";

const check = (typed: string) => {
  const parsed = email.safeParse(typed);
  return parsed.success ? { value: parsed.data } : { problem: parsed.error.issues[0]!.message };
};

export function ChangeEmailDialog({ hasPassword, onClose }: { hasPassword: boolean; onClose: () => void }) {
  return (
    <ContactDialog
      kind="email"
      title="Change email"
      description="We will send a code to the new address. Your email changes when you enter it."
      field={{ label: "New email", type: "email", autoComplete: "email" }}
      check={check}
      done="Your email was changed."
      hasPassword={hasPassword}
      onClose={onClose}
    />
  );
}
