import { newPassword } from "@pwr-bldr/shared";
import { z } from "zod";

/** The two fields of the reset screens. */
export const resetForm = z
  .object({ password: newPassword, confirm: z.string() })
  .refine((v) => v.password === v.confirm, { path: ["confirm"], message: "The passwords do not match." });

export type ResetValues = z.infer<typeof resetForm>;
