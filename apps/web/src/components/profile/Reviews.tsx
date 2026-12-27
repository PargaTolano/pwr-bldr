import type { CoachReviews, PublicProfile } from "@pwr-bldr/shared";
import { useState } from "react";
import { useRemainingReviews } from "../../api/profile";
import { friendlyMessage } from "../../lib/errorMessages";
import { ProfileSection, sectionAction } from "./ProfileSection";
import { RatingBreakdown } from "./RatingBreakdown";
import { ReviewCard } from "./ReviewCard";
import { ReviewDialog } from "./ReviewDialog";

export const REVIEWS = {
  slot: "reviews",
  title: "Coaching reviews",
  description: "Only trainees coached for 4+ weeks can leave a review",
};

const NONE: CoachReviews = { average: null, count: 0, breakdown: [0, 0, 0, 0, 0], first: [] };

/** The reviews of a coach: the 4 newest, and the rest on request (009 US8). */
export function Reviews({ profile }: { profile: PublicProfile }) {
  const [all, setAll] = useState(false);
  const [writing, setWriting] = useState(false);
  const { viewer } = profile;
  const reviews = profile.reviews ?? NONE;
  const more = reviews.count > reviews.first.length;
  const rest = useRemainingReviews(profile.handle, all && more);
  // A review written in between can move one from the first ones to the rest.
  const shown = new Map([...reviews.first, ...(all ? (rest.data ?? []) : [])].map((review) => [review.handle, review]));

  // A former trainee can write the first review of someone who coaches nobody now.
  if (!profile.reviews && !viewer.canReview) return null;
  return (
    <ProfileSection
      {...REVIEWS}
      action={
        (viewer.canReview || (more && !rest.data)) && (
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            {viewer.canReview && (
              <button type="button" className={sectionAction} onClick={() => setWriting(true)}>
                {viewer.review ? "Edit your review" : "Leave a review"}
              </button>
            )}
            {more && !rest.data && (
              <button type="button" className={sectionAction} disabled={rest.isFetching} onClick={() => (all ? void rest.refetch() : setAll(true))}>
                See all {reviews.count.toLocaleString("en-US")} reviews
              </button>
            )}
          </div>
        )
      }
    >
      {rest.isError && (
        <p role="alert" className="text-body text-danger">
          {friendlyMessage(rest.error, "load the reviews")}
        </p>
      )}
      {reviews.count === 0 ? (
        <p className="text-body text-text-muted">No reviews yet.</p>
      ) : (
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
          <RatingBreakdown reviews={reviews} />
          <ul data-slot="review-list" className="grid min-w-0 grid-cols-1 items-start gap-3 lg:flex-1 lg:grid-cols-2 lg:gap-4">
            {[...shown.values()].map((review) => (
              <ReviewCard key={review.handle} review={review} />
            ))}
          </ul>
        </div>
      )}
      {writing && <ReviewDialog profile={profile} onClose={() => setWriting(false)} />}
    </ProfileSection>
  );
}
