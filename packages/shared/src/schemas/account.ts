import { z } from "zod";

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
