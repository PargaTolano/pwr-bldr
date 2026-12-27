import { z } from "zod";
import { email, newPassword, passkeyCredential, phoneNumber, sixDigitCode } from "./auth";

// ---- Profile (contracts/api.md of feature 008) ----

export const NEW_HANDLE = /^[A-Za-z0-9._-]{3,30}$/;
export const HANDLE_RULE = "Use 3 to 30 letters, numbers, dots, underscores or hyphens.";
export const HANDLE_DAYS = 30;
export const DISPLAY_NAME_MAX = 50;
export const BIO_MAX = 160;

export const PICTURE_TYPES = ["image/png", "image/jpeg"];
export const PICTURE_MIN_PX = 256;
export const PICTURE_MAX_BYTES = 5 * 1024 * 1024;
export const PICTURE_MESSAGES = {
  type: "Choose a PNG or JPG picture.",
  size: "The picture must be 5 MB or smaller.",
  dimensions: `The picture must be at least ${PICTURE_MIN_PX} × ${PICTURE_MIN_PX} px.`,
};

/** Characters as the database counts them, not UTF-16 units. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .refine((text) => [...text].length <= max, `Use at most ${max} characters.`)
    .transform((text) => text || null);

/**
 * The handle's own rule is not here: a handle that stays the same is not checked, because one made
 * from an email may be outside it (FR-017).
 */
export const profileInput = z.object({
  handle: z.string().min(1, HANDLE_RULE).max(320, HANDLE_RULE),
  displayName: optionalText(DISPLAY_NAME_MAX),
  bio: optionalText(BIO_MAX),
  showReviews: z.boolean(),
  featurePrograms: z.boolean(),
  acceptTrainees: z.boolean(),
  removePicture: z.boolean(),
});

export type ProfileData = z.input<typeof profileInput>;
export type ProfileInput = z.output<typeof profileInput>;

export interface Profile {
  /** Without "@". */
  handle: string;
  /** When the handle may change again, or null when it may change now. */
  handleChangeableAt: string | null;
  displayName: string | null;
  bio: string | null;
  pictureUrl: string | null;
  showReviews: boolean;
  featurePrograms: boolean;
  acceptTrainees: boolean;
}

// ---- Security ----

/** What a Google confirmation may be used for (R11). One confirmation serves one of them, once. */
export const CONFIRM_ACTIONS = [
  "password",
  "link-google",
  "unlink-google",
  "email",
  "phone",
  "two-factor",
  "recovery-codes",
  "delete-account",
] as const;
export type ConfirmAction = (typeof CONFIRM_ACTIONS)[number];

/** Users with a password send it; the others confirm with Google beforehand. */
const currentPassword = z.string().max(128, "Use at most 128 characters.").optional();

export const confirmInput = z.object({ currentPassword });
export const changePasswordInput = z.object({ password: newPassword, currentPassword });
export type ChangePasswordData = z.input<typeof changePasswordInput>;

export const changeEmailInput = z.object({ email, currentPassword });
export const verifyEmailInput = z.object({ email, code: sixDigitCode });
export const changePhoneInput = z.object({ phone: phoneNumber, currentPassword });
export const verifyPhoneInput = z.object({ phone: phoneNumber, code: sixDigitCode });

export const TWO_FACTOR_TYPES = ["totp", "sms", "webauthn"] as const;
export type TwoFactorType = (typeof TWO_FACTOR_TYPES)[number];

export const startTwoFactorInput = z.object({ type: z.enum(TWO_FACTOR_TYPES), currentPassword });
export const verifyTwoFactorInput = z.object({
  challengeId: z.uuid(),
  code: sixDigitCode.optional(),
  credential: passkeyCredential.optional(),
});
export type TwoFactorProof = z.output<typeof verifyTwoFactorInput>;

export interface TwoFactorSetup {
  methodId: string;
  challengeId: string;
  /** For an authenticator app: the picture to scan, as a data URL, and the key to type instead. */
  totp?: { qr: string; secret: string };
  webauthn?: Record<string, unknown>;
}

/** A path of this app: never another origin. */
export const localPath = z
  .string()
  .max(500)
  .regex(/^\/(?![/\\])[^\\\u0000-\u001f]*$/, "Use a path of this app.");

export const googleQuery = z
  .object({
    // Linking is not a visit: it starts with a request that confirms identity.
    purpose: z.enum(["login", "confirm"]),
    returnTo: localPath.default("/"),
    popup: z.literal("1").optional(),
    action: z.enum(CONFIRM_ACTIONS).optional(),
  })
  .refine((query) => query.purpose !== "confirm" || query.action, { path: ["action"], message: "Say what to confirm." });
export type GoogleQuery = z.output<typeof googleQuery>;

export interface TwoFactorMethod {
  id: string;
  name: string;
  createdAt: string;
}

export interface Security {
  email: string;
  /** Masked. */
  phone: string | null;
  methods: {
    email: { primary: boolean; set: boolean; changedAt: string | null };
    google: { primary: boolean; linked: boolean; email: string | null };
  };
  twoFactor: {
    totp: TwoFactorMethod[];
    sms: TwoFactorMethod[];
    webauthn: TwoFactorMethod[];
    recoveryCodesLeft: number | null;
    removalAt: string | null;
  };
}
