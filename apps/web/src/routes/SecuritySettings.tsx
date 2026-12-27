import type { Security, TwoFactorMethod, TwoFactorType } from "@pwr-bldr/shared";
import { useQueryClient } from "@tanstack/react-query";
import { type ReactNode, useState } from "react";
import { Navigate, useSearchParams } from "react-router";
import { useCancelRemoval, useSecurity } from "../api/account";
import { useAuthConfig } from "../api/auth";
import { ApiError } from "../api/client";
import { ChangeEmailDialog } from "../components/account/ChangeEmailDialog";
import { ChangePasswordDialog } from "../components/account/ChangePasswordDialog";
import { ChangePhoneDialog } from "../components/account/ChangePhoneDialog";
import { DeleteAccountDialog } from "../components/account/DeleteAccountDialog";
import { LinkGoogleDialog } from "../components/account/LinkGoogleDialog";
import { PageHeader } from "../components/account/PageHeader";
import { RecoveryCodesDialog, SaveCodesDialog } from "../components/account/RecoveryCodesDialog";
import { SecurityRow, type Status } from "../components/account/SecurityRow";
import { SetPasswordDialog } from "../components/account/SetPasswordDialog";
import { SettingsCard } from "../components/account/SettingsCard";
import { ManageTwoFactorDialog, SetUpTwoFactorDialog } from "../components/account/TwoFactorDialogs";
import { UnlinkGoogleDialog } from "../components/account/UnlinkGoogleDialog";
import { ServiceButton } from "../components/auth/ServiceButton";
import { Icon } from "../components/Icon";
import { Button } from "../components/ui/button";
import { Skeleton, SkeletonRegion } from "../components/ui/skeleton";
import { longDate } from "../lib/dates";
import { friendlyMessage, googleProblem, NOT_CONFIGURED } from "../lib/errorMessages";

const CARD = "px-4 pt-4 pb-1 *:first:pb-4 md:px-6 md:pt-6 md:pb-2";
const PRIMARY: Status = { label: "Primary", tone: "success" };
const LAST_METHOD = "You need at least one way to sign in.";

/** "3 months ago". */
function ago(iso: string): string {
  const days = Math.floor((Date.now() - Date.parse(iso)) / (24 * 60 * 60_000));
  const format = new Intl.RelativeTimeFormat("en-US", { numeric: "auto" });
  if (days < 30) return format.format(-Math.max(0, days), "day");
  if (days < 365) return format.format(-Math.round(days / 30.44), "month");
  return format.format(-Math.floor(days / 365), "year");
}

/** Account settings, Security (008 US5 to US8). The danger zone needs no data, so it is always there. */
export function SecuritySettings() {
  const query = useSecurity();
  const [params] = useSearchParams();
  const problem = params.get("error");

  // Removing the method this session was verified with asks for the second step again.
  if (query.error instanceof ApiError && query.error.code === "second_step_required") {
    return <Navigate to="/second-step" state={{ from: "/account/security" }} replace />;
  }
  return (
    <>
      <PageHeader title="Security" summary="Manage how you sign in, how we reach you, and extra protection for your account." />
      {problem && (
        <p role="alert" className="text-body text-danger">
          {googleProblem(problem)}
        </p>
      )}
      {query.isPending && (
        <SkeletonRegion className="flex flex-col gap-5 md:gap-6">
          <Skeleton className="h-90 md:h-59" />
          <Skeleton className="h-89.5 md:h-62.5" />
          <Skeleton className="h-151 md:h-94" />
        </SkeletonRegion>
      )}
      {query.isError && (
        <p role="alert" className="text-body text-danger">
          {friendlyMessage(query.error, "load your security settings")}
        </p>
      )}
      {query.data && (
        <div className="flex flex-col gap-5 md:gap-6">
          <SignInMethods {...query.data.methods} />
          <ContactDetails {...query.data} />
          <TwoFactor {...query.data} />
        </div>
      )}
      <DangerZone />
    </>
  );
}

function SignInMethods({ email, google }: Security["methods"]) {
  const config = useAuthConfig();
  const [dialog, setDialog] = useState<"change" | "set" | "link" | "unlink" | null>(null);
  const close = () => setDialog(null);

  const password = [
    email.primary ? "Your registration method." : "",
    email.changedAt ? `Password last changed ${ago(email.changedAt)}.` : "",
  ]
    .filter(Boolean)
    .join(" ");
  const summary = google.primary
    ? "You registered with Google."
    : `You registered with email. ${google.linked ? "Google is linked too." : "Link Google to sign in with one click."}`;

  const primary = (isPrimary: boolean) => (isPrimary ? [PRIMARY] : []);
  let googleAction: ReactNode;
  if (google.linked) {
    googleAction = (
      <ServiceButton
        className="items-start md:items-end"
        buttonClassName="w-auto"
        unavailable={email.set ? undefined : LAST_METHOD}
        onClick={() => setDialog("unlink")}
      >
        Unlink Google
      </ServiceButton>
    );
  } else if (config.data?.google) {
    googleAction = (
      <Button variant="secondary" onClick={() => setDialog("link")}>
        Link Google
      </Button>
    );
  } else if (config.data) {
    googleAction = (
      <ServiceButton className="items-start md:items-end" buttonClassName="w-auto" unavailable={NOT_CONFIGURED.google}>
        Link Google
      </ServiceButton>
    );
  }

  return (
    <SettingsCard slot="card-sign-in" title="Sign-in methods" description={summary} className={CARD}>
      <SecurityRow
        icon={<Icon.Mail />}
        title="Email & password"
        status={[...primary(email.primary), ...(email.set ? [] : [{ label: "Not set", tone: "neutral" } as const])]}
        description={email.set ? password || "Sign in with your email and password." : "Set a password to also sign in with your email."}
      >
        <Button variant="secondary" onClick={() => setDialog(email.set ? "change" : "set")}>
          {email.set ? "Change password" : "Set password"}
        </Button>
      </SecurityRow>
      <SecurityRow
        icon={<Icon.Google />}
        title="Google"
        status={[
          ...primary(google.primary),
          google.linked ? { label: "Linked", tone: "success" } : { label: "Not linked", tone: "neutral" },
        ]}
        description={
          google.linked
            ? google.email
              ? `Signed in as ${google.email}.`
              : "Sign in with your Google account."
            : "Sign in with your Google account instead of a password."
        }
      >
        {googleAction}
      </SecurityRow>
      {dialog === "change" && <ChangePasswordDialog onClose={close} />}
      {dialog === "set" && <SetPasswordDialog onClose={close} />}
      {dialog === "link" && <LinkGoogleDialog onClose={close} />}
      {dialog === "unlink" && <UnlinkGoogleDialog onClose={close} />}
    </SettingsCard>
  );
}

const verified: Status[] = [{ label: "Verified", tone: "success" }];

function ContactDetails({ email, phone, methods }: Security) {
  const config = useAuthConfig();
  const [dialog, setDialog] = useState<"email" | "phone" | null>(null);
  const close = () => setDialog(null);
  const hasPassword = methods.email.set;
  const phoneAction = phone ? "Change phone" : "Add phone";

  return (
    <SettingsCard
      slot="card-contact"
      title="Contact details"
      description="Used for sign-in links, recovery messages and security alerts. Changes are confirmed by a code sent to the new address or number."
      className={CARD}
    >
      <SecurityRow icon={<Icon.Mail />} title="Email address" status={verified} description={email}>
        <Button variant="secondary" onClick={() => setDialog("email")}>
          Change email
        </Button>
      </SecurityRow>
      <SecurityRow
        icon={<Icon.Phone />}
        title="Phone number"
        status={phone ? verified : [{ label: "Not set up", tone: "warning" }]}
        description={phone ? `${phone} · used for password recovery texts` : "Add a number to recover your password by text."}
      >
        {config.data && (
          <ServiceButton
            className="items-start md:items-end"
            buttonClassName="w-auto"
            unavailable={config.data.sms ? undefined : NOT_CONFIGURED.sms}
            onClick={() => setDialog("phone")}
          >
            {phoneAction}
          </ServiceButton>
        )}
      </SecurityRow>
      {dialog === "email" && <ChangeEmailDialog hasPassword={hasPassword} onClose={close} />}
      {dialog === "phone" && <ChangePhoneDialog title={phoneAction} hasPassword={hasPassword} onClose={close} />}
    </SettingsCard>
  );
}

const enabled = (methods: TwoFactorMethod[]): Status[] => [
  methods.length ? { label: "Enabled", tone: "success" } : { label: "Not set up", tone: "warning" },
];

type TwoFactorDialog =
  | { kind: "set-up"; type: TwoFactorType }
  | { kind: "manage"; type: TwoFactorType }
  | { kind: "codes" }
  | { kind: "new-codes"; codes: string[] }
  | { kind: "phone" };

function TwoFactor({ phone, methods, twoFactor }: Security) {
  const { totp, sms, webauthn, recoveryCodesLeft, removalAt } = twoFactor;
  const config = useAuthConfig();
  const client = useQueryClient();
  const cancel = useCancelRemoval();
  const [dialog, setDialog] = useState<TwoFactorDialog | null>(null);
  const hasPassword = methods.email.set;
  const first = !totp.length && !sms.length && !webauthn.length;

  // Read again only now: after the codes are replaced, that may ask for the second step.
  const close = () => {
    setDialog(null);
    void client.invalidateQueries({ queryKey: ["security"] });
  };
  const setUp = (type: TwoFactorType) => () => setDialog({ kind: "set-up", type });
  const action = (type: TwoFactorType, existing: TwoFactorMethod[], label = "Set up") => (
    <Button variant="secondary" onClick={existing.length ? () => setDialog({ kind: "manage", type }) : setUp(type)}>
      {existing.length ? "Manage" : label}
    </Button>
  );
  const listed = { totp, sms, webauthn };

  return (
    <SettingsCard
      slot="card-two-factor"
      title="Two-factor authentication"
      description="Ask for a second step after your password. Add at least two methods so you can't get locked out."
      className={CARD}
    >
      {removalAt && (
        <div className="flex flex-col items-start gap-3 rounded-md bg-warning-subtle p-3 md:flex-row md:items-center">
          <p className="flex-1 text-body text-text">
            Two-factor will be removed on {longDate(removalAt)}. If you did not ask for this, cancel it and change your
            password.
          </p>
          <Button variant="secondary" disabled={cancel.isPending} onClick={() => cancel.mutate()}>
            Cancel removal
          </Button>
          {cancel.error && (
            <p role="alert" className="text-body text-danger">
              {friendlyMessage(cancel.error, "cancel the removal")}
            </p>
          )}
        </div>
      )}
      <SecurityRow
        icon={<Icon.Shield />}
        title="Authenticator app"
        status={enabled(totp)}
        description="6-digit codes from 1Password, Authy or Google Authenticator."
      >
        {action("totp", totp)}
      </SecurityRow>
      <SecurityRow
        icon={<Icon.Phone />}
        title="Text message (SMS)"
        status={enabled(sms)}
        description={phone ? `Get a code by text at ${phone}.` : "Get a code by text message."}
      >
        {!sms.length && config.data && !config.data.sms ? (
          <ServiceButton className="items-start md:items-end" buttonClassName="w-auto" unavailable={NOT_CONFIGURED.sms}>
            Set up
          </ServiceButton>
        ) : (
          action("sms", sms)
        )}
      </SecurityRow>
      <SecurityRow
        icon={<Icon.Key />}
        title="Security key or passkey"
        status={enabled(webauthn)}
        description="Tap a hardware key (e.g. YubiKey) or use your device's passkey."
      >
        {action("webauthn", webauthn, "Add key")}
      </SecurityRow>
      <SecurityRow
        icon={<Icon.Lock />}
        title="Recovery codes"
        description={
          recoveryCodesLeft === null
            ? "Created when you add your first method."
            : `${recoveryCodesLeft} of 10 single-use codes left. Keep them somewhere safe.`
        }
      >
        {recoveryCodesLeft !== null && (
          <Button variant="secondary" onClick={() => setDialog({ kind: "codes" })}>
            View codes
          </Button>
        )}
      </SecurityRow>
      {dialog?.kind === "set-up" && (
        <SetUpTwoFactorDialog
          type={dialog.type}
          first={first}
          hasPassword={hasPassword}
          hasPhone={!!phone}
          onAddPhone={() => setDialog({ kind: "phone" })}
          onDone={(codes) => (codes ? setDialog({ kind: "new-codes", codes }) : close())}
          onClose={close}
        />
      )}
      {dialog?.kind === "manage" && (
        <ManageTwoFactorDialog
          type={dialog.type}
          methods={listed[dialog.type]}
          hasPassword={hasPassword}
          // Text messages go to the one phone number of the account.
          onAdd={dialog.type === "sms" ? undefined : setUp(dialog.type)}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === "codes" && (
        <RecoveryCodesDialog
          left={recoveryCodesLeft ?? 0}
          hasPassword={hasPassword}
          onCreated={(codes) => setDialog({ kind: "new-codes", codes })}
          onClose={() => setDialog(null)}
        />
      )}
      {dialog?.kind === "new-codes" && <SaveCodesDialog codes={dialog.codes} onClose={close} />}
      {dialog?.kind === "phone" && <ChangePhoneDialog title="Add phone" hasPassword={hasPassword} onClose={close} />}
    </SettingsCard>
  );
}

function DangerZone() {
  const [deleting, setDeleting] = useState(false);
  return (
    <SettingsCard slot="card-danger" title="Danger zone" description="These actions can't be undone." className={`${CARD} border-danger`}>
      <SecurityRow
        danger
        icon={<Icon.Trash />}
        title="Delete account"
        description="Close your account and hide your profile and reviews. Trainees keep their programs, and your public programs stay on the Hub."
      >
        <Button variant="danger" onClick={() => setDeleting(true)}>
          Delete account
        </Button>
      </SecurityRow>
      {deleting && <DeleteAccountDialog onClose={() => setDeleting(false)} />}
    </SettingsCard>
  );
}
