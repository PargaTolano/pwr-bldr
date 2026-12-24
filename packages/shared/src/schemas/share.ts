import { z } from "zod";
import { email } from "./auth";

export const SHARE_LEVELS = ["FULL", "VIEW_COPY", "TRAINEE"] as const;
export const shareLevel = z.enum(SHARE_LEVELS);
export type ShareLevel = z.infer<typeof shareLevel>;

export const SET_STATUSES = ["PENDING", "COMPLETED", "ATTEMPTED"] as const;
export const setStatus = z.enum(SET_STATUSES);
export type SetStatus = z.infer<typeof setStatus>;

/** A user's role on one program (research R2). */
export type ProgramRole = "OWNER" | ShareLevel | "VISITOR" | "FORMER_COACH";

export const setNotes = z.string().max(500, "Use at most 500 characters.");

export const shareInput = z.object({ email, level: shareLevel });
export type ShareInput = z.infer<typeof shareInput>;

export interface ShareSummary {
  id: string;
  programId: string;
  recipientEmail: string;
  level: ShareLevel;
  createdAt: string;
}

/** Feedback recorded outside editing mode (FR-026). `null` clears a performed value. */
export const feedbackInput = z
  .object({
    version: z.number().int().min(1),
    status: setStatus.optional(),
    failureReason: setNotes.optional(),
    notes: setNotes.optional(),
    performed: z.record(z.uuid(), z.number().nullable()).optional(),
  })
  .refine(
    (input) =>
      input.status !== undefined ||
      input.failureReason !== undefined ||
      input.notes !== undefined ||
      input.performed !== undefined,
    { message: "Change at least one field." },
  );
export type FeedbackInput = z.infer<typeof feedbackInput>;
export type FeedbackChange = Omit<FeedbackInput, "version">;
