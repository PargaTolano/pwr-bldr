import { FEATURED_PROGRAMS } from "@pwr-bldr/shared";
import { Link, Navigate, useParams } from "react-router";
import { usePublicProfile } from "../api/profile";
import { CARD_GRID, CARD_SKELETON, ProgramCard } from "../components/hub/ProgramCard";
import { ProfileHeader } from "../components/profile/ProfileHeader";
import { ProfileSection, sectionAction } from "../components/profile/ProfileSection";
import { REVIEWS, Reviews } from "../components/profile/Reviews";
import { Button } from "../components/ui/button";
import { Skeleton, SkeletonRegion } from "../components/ui/skeleton";
import { cn } from "../lib/cn";
import { friendlyMessage } from "../lib/errorMessages";

const FEATURED = { slot: "featured-programs", title: "Featured programs", description: "Public on the Hub · most copied first" };

/** Below 1024 px each review is as tall as its text; these are the drawn heights. */
const REVIEW_HEIGHTS = ["h-41.5", "h-37.5", "h-46.5", "h-41.5"];

/** Design "Loading · Public profile" (nodes 14582 and 14900). */
function Loading() {
  return (
    <SkeletonRegion className="flex flex-col gap-7 md:gap-8">
      <Skeleton className="h-124 lg:h-64" />
      <ProfileSection {...FEATURED}>
        <div data-slot="program-grid" className={CARD_GRID}>
          {Array.from({ length: FEATURED_PROGRAMS }, (_, i) => (
            <Skeleton key={i} className={CARD_SKELETON} />
          ))}
        </div>
      </ProfileSection>
      <ProfileSection {...REVIEWS}>
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start">
          <Skeleton className="h-48.5 lg:w-65 lg:shrink-0" />
          <div data-slot="review-list" className="grid grid-cols-1 gap-3 lg:flex-1 lg:grid-cols-2 lg:gap-4">
            {REVIEW_HEIGHTS.map((height, i) => (
              <Skeleton key={i} className={cn(height, "lg:h-37.5")} />
            ))}
          </div>
        </div>
      </ProfileSection>
    </SkeletonRegion>
  );
}

function NotFound() {
  return (
    <div
      data-slot="empty-state"
      className="flex flex-col items-center gap-3 rounded-lg border border-border-color bg-surface px-6 py-12 text-center"
    >
      <h1 className="text-body-strong text-text">Profile not found</h1>
      <p className="text-body text-text-muted">Check the handle, or look for programs on the Hub.</p>
      <Button asChild variant="secondary">
        <Link to="/hub">Go to the Hub</Link>
      </Button>
    </div>
  );
}

/** Someone's public profile, at `/@handle` (009 US7). */
export function PublicProfile() {
  const { handle = "" } = useParams();
  // React Router has no dynamic part after "@" (009 research R13).
  if (!handle.startsWith("@")) return <Navigate to="/programs" replace />;
  return <Profile handle={handle.slice(1)} />;
}

function Profile({ handle }: { handle: string }) {
  const { data: profile, isPending, error } = usePublicProfile(handle);

  if (isPending) return <Loading />;
  if (profile === null) return <NotFound />;
  if (!profile) {
    return (
      <p role="alert" className="text-body text-danger">
        {friendlyMessage(error, "load this profile")}
      </p>
    );
  }
  return (
    // The gaps between the sections are those of the app shell.
    <>
      <ProfileHeader profile={profile} />
      {profile.featured && profile.featured.length > 0 && (
        <ProfileSection
          {...FEATURED}
          action={
            <Link className={sectionAction} to={`/hub?${new URLSearchParams({ by: profile.handle.slice(1) })}`}>
              See all {profile.publicPrograms.toLocaleString("en-US")} on the Hub
            </Link>
          }
        >
          <div data-slot="program-grid" className={CARD_GRID}>
            {profile.featured.map((program) => (
              <ProgramCard key={program.id} program={program} />
            ))}
          </div>
        </ProfileSection>
      )}
      <Reviews profile={profile} />
    </>
  );
}
