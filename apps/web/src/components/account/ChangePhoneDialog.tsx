import { phoneNumber } from "@pwr-bldr/shared";
import { ContactDialog } from "./ContactDialog";

const check = (typed: string) => {
  const parsed = phoneNumber.safeParse(typed);
  return parsed.success ? { value: parsed.data } : { problem: parsed.error.issues[0]!.message };
};

interface Props {
  /** "Add phone" or "Change phone". */
  title: string;
  hasPassword: boolean;
  onClose: () => void;
}

export function ChangePhoneDialog({ title, hasPassword, onClose }: Props) {
  return (
    <ContactDialog
      kind="phone"
      title={title}
      description="We will text a code to the number, with its country code."
      field={{ label: "Phone number", type: "tel", autoComplete: "tel", placeholder: "+1 415 555 0132" }}
      check={check}
      done="Your phone number was saved."
      hasPassword={hasPassword}
      onClose={onClose}
    />
  );
}
