import type { CoachReviews } from "@pwr-bldr/shared";

/** How many reviews give each number of stars (design "Breakdown", node 10106). */
export function RatingBreakdown({ reviews }: { reviews: CoachReviews }) {
  return (
    <div data-slot="rating-breakdown" className="flex flex-col gap-3 rounded-lg border border-border-color bg-surface p-4 lg:w-65 lg:shrink-0">
      <h3 className="text-body-strong text-text">Rating breakdown</h3>
      <ul className="flex flex-col gap-3">
        {reviews.breakdown.map((count, i) => {
          const stars = 5 - i;
          return (
            <li key={stars} className="flex h-4 items-center gap-2 text-body-sm text-text-muted">
              <span aria-hidden="true" className="w-7 shrink-0">
                {stars} ★
              </span>
              <span className="sr-only">
                {stars} {stars === 1 ? "star" : "stars"}:{" "}
              </span>
              <span aria-hidden="true" className="flex h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-surface-raised">
                <span className="bg-warning" style={{ width: `${reviews.count ? (count / reviews.count) * 100 : 0}%` }} />
              </span>
              <span className="min-w-5 shrink-0">{count.toLocaleString("en-US")}</span>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
