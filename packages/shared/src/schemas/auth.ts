import { parsePhoneNumberFromString } from "libphonenumber-js";
import { z } from "zod";

export const email = z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address."));

export const PASSWORD_MIN = 12;
/** Auth's hashes read at most this many bytes. */
export const PASSWORD_MAX_BYTES = 72;

function utf8Bytes(text: string): number {
  let bytes = 0;
  for (const char of text) {
    const code = char.codePointAt(0)!;
    bytes += code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
  }
  return bytes;
}

export interface PasswordRequirement {
  id: "length" | "symbol" | "bytes";
  label: string;
  met: boolean;
}

/** Each rule for a new password with whether it is met, for the form and the API (FR-032). */
export function passwordRequirements(password: string): PasswordRequirement[] {
  return [
    { id: "length", label: `At least ${PASSWORD_MIN} characters`, met: [...password].length >= PASSWORD_MIN },
    { id: "symbol", label: "Contains a number or symbol", met: /[\p{N}\p{P}\p{S}]/u.test(password) },
    { id: "bytes", label: `At most ${PASSWORD_MAX_BYTES} bytes`, met: utf8Bytes(password) <= PASSWORD_MAX_BYTES },
  ];
}

export const newPassword = z.string().superRefine((password, ctx) => {
  const messages = {
    length: `Use at least ${PASSWORD_MIN} characters.`,
    symbol: "Add a number or a symbol.",
    bytes: "This password is too long.",
  };
  for (const rule of passwordRequirements(password)) {
    if (!rule.met) ctx.addIssue({ code: "custom", message: messages[rule.id] });
  }
});

export const registerInput = z.object({ email, password: newPassword });

/** Old passwords keep working whatever their length up to 128 (FR-034). */
export const loginInput = z.object({
  email,
  password: z.string().min(1, "Enter your password.").max(128, "Use at most 128 characters."),
});

export const emailInput = z.object({ email });
export const tokenInput = z.object({ token: z.string().min(1).max(500) });

// ---- Recovery (contracts/api.md) ----

/** What was typed: an email, or a phone number with its country code, in E.164. */
export function parseContact(to: string): { email: string } | { phone: string } | null {
  if (to.includes("@")) {
    const parsed = email.safeParse(to);
    return parsed.success ? { email: parsed.data } : null;
  }
  const phone = parsePhoneNumberFromString(to.trim());
  return phone?.isPossible() ? { phone: phone.number } : null;
}

/** A full number with its country code, to E.164. */
export const phoneNumber = z.string().max(40).transform((value, ctx) => {
  const parsed = parsePhoneNumberFromString(value.trim());
  if (parsed?.isPossible()) return parsed.number as string;
  ctx.addIssue({ code: "custom", message: "Enter a phone number with its country code, such as +1." });
  return z.NEVER;
});

/** The code of a text or an email. */
export const sixDigitCode = z.string().regex(/^\d{6}$/, "Enter the 6-digit code.");

/** A number with all but its last 4 digits hidden. */
export function maskPhone(number: string): string {
  const code = parsePhoneNumberFromString(number)?.countryCallingCode;
  const last = number.slice(-4);
  if (code === "1") return `+1 (•••) •••-${last}`;
  return code ? `+${code} ••• ${last}` : `•••• ${last}`;
}

/** The email or the E.164 number behind what was typed. */
export const contact = z.string().max(320).transform((to, ctx) => {
  const parsed = parseContact(to);
  if (parsed) return parsed;
  ctx.addIssue({ code: "custom", message: "Enter an email or a phone number with its country code, such as +1." });
  return z.NEVER;
});

export const recoveryInput = z.object({ to: contact, channel: z.enum(["email", "sms"]) });
export const newPasswordInput = z.object({ password: newPassword });
export const recoveryCodeInput = z.object({
  to: contact,
  code: sixDigitCode,
  password: newPassword,
});

export type RecoveryInput = z.input<typeof recoveryInput>;
export type RecoveryCodeInput = z.input<typeof recoveryCodeInput>;
export interface Recovery {
  email: string;
  /** When the link stops working. */
  expiresAt: string;
  /** Present when the account has two-factor. */
  secondStep?: SecondStep;
}

export type RegisterInput = z.infer<typeof registerInput>;
export type LoginInput = z.infer<typeof loginInput>;

export interface SessionUser {
  id: string;
  email: string;
  /** Without "@". */
  handle: string;
  displayName: string | null;
  pictureUrl: string | null;
}

export interface SecondStep {
  methods: { id: string; type: "totp" | "sms" | "webauthn" }[];
  recoveryCodes: boolean;
  /** Masked. */
  phone: string | null;
}

/** What a passkey's browser dialog answered, passed on to Auth unread. */
export const passkeyCredential = z.record(z.string(), z.unknown());

export const secondStepChallengeInput = z.object({ methodId: z.uuid() });

/** A method's code or passkey answer, or one of the recovery codes. */
export const secondStepVerifyInput = z.union([
  z.object({ recoveryCode: z.string().trim().toLowerCase().min(1, "Enter a recovery code.").max(64) }),
  z.object({
    methodId: z.uuid(),
    challengeId: z.uuid(),
    code: sixDigitCode.optional(),
    credential: passkeyCredential.optional(),
  }),
]);
export type SecondStepProof = z.output<typeof secondStepVerifyInput>;

export interface SecondStepChallenge {
  challengeId: string;
  /** With a text message: when another may be asked for. */
  resendAt?: string;
  /** With a passkey: the options for the browser's dialog. */
  webauthn?: Record<string, unknown>;
}

export interface AuthConfig {
  google: boolean;
  sms: boolean;
}
