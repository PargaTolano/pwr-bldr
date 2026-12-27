import { z } from "zod";
import type { ProgramCardData } from "./hub";

/** A profile lists at most this many programs, the most copied ones (009 FR-055). */
export const FEATURED_PROGRAMS = 6;

/** Of the reviews, this many come with the profile and the rest on request (009 FR-057). */
export const FIRST_REVIEWS = 4;
export const REVIEW_MAX = 500;

export const reviewInput = z.object({
  stars: z.number({ error: "Choose 1 to 5 stars." }).int().min(1, "Choose 1 to 5 stars.").max(5, "Choose 1 to 5 stars."),
  /** Characters as the database counts them, not UTF-16 units. */
  text: z
    .string()
    .trim()
    .refine((text) => [...text].length <= REVIEW_MAX, `Use at most ${REVIEW_MAX} characters.`),
});
export type ReviewInput = z.infer<typeof reviewInput>;

export const coachingRequestInput = z.object({ handle: z.string().min(1).max(320) });
export const acceptRequestInput = z.object({ programId: z.uuid("Choose a program.") });

/** One trainee's review of a coach, as everyone sees it. */
export interface CoachReview {
  /** With "@". */
  handle: string;
  pictureUrl: string | null;
  stars: number;
  text: string;
  updatedAt: string;
  coachedDays: number;
  /** The name of the program of their latest coaching. */
  program: string;
}

export interface CoachReviews {
  average: number | null;
  count: number;
  /** How many reviews give 5, 4, 3, 2 and 1 stars. */
  breakdown: [number, number, number, number, number];
  /** The newest ones. */
  first: CoachReview[];
}

/** `GET /profiles/:handle` (009 contracts/api.md). Never an email, a phone or a private program. */
export interface PublicProfile {
  /** With "@". */
  handle: string;
  displayName: string | null;
  pictureUrl: string | null;
  bio: string | null;
  joinedAt: string;
  publicPrograms: number;
  /** Null without active trainees. */
  coach: { activeTrainees: number } | null;
  /** Null when the owner switched it off. */
  featured: ProgramCardData[] | null;
  /** Null when switched off, or for someone with neither trainees nor reviews. */
  reviews: CoachReviews | null;
  /** What the caller may do here. */
  viewer: {
    own: boolean;
    canRequest: boolean;
    requestId: string | null;
    canReview: boolean;
    /** The program a review would name, for someone who can write one. */
    reviewProgram: string | null;
    review: { stars: number; text: string } | null;
  };
}
