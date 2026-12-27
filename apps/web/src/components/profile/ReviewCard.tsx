import type { CoachReview } from "@pwr-bldr/shared";
import { Link } from "react-router";
import { coachedFor } from "../../lib/coachedFor";
import { profilePath } from "../../lib/profilePath";
import { Avatar } from "../ui/avatar";
import { Rating } from "../ui/rating";

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { dateStyle: "medium" });

/** One trainee's review (design "Review card", node 9060). */
export function ReviewCard({ review }: { review: CoachReview }) {
  const context = `Coached ${coachedFor(review.coachedDays)} · ${review.program}`;
  return (
    <li data-slot="review-card" className="flex min-w-0 flex-col gap-3 rounded-lg border border-border-color bg-surface p-4">
      <div className="flex min-w-0 items-center gap-2">
        <Avatar src={review.pictureUrl} handle={review.handle} className="size-8 bg-surface-raised text-caption" />
        <div className="flex min-w-0 flex-1 flex-col">
          <Link
            to={profilePath(review.handle)}
            className="max-w-full self-start truncate rounded-sm text-body-strong text-text underline-offset-4 outline-none hover:underline focus-visible:ring-2 focus-visible:ring-focus"
          >
            {review.handle}
          </Link>
          <p className="text-caption wrap-anywhere text-text-muted">{context}</p>
        </div>
        <Rating value={review.stars} />
      </div>
      {review.text && <p className="text-body wrap-anywhere whitespace-pre-line text-text">{review.text}</p>}
      <p className="text-caption text-text-muted">{day(review.updatedAt)}</p>
    </li>
  );
}
