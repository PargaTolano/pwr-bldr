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
    { id: "symbol", label: "A number or symbol", met: /[\p{N}\p{P}\p{S}]/u.test(password) },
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

export interface AuthConfig {
  google: boolean;
  sms: boolean;
}
