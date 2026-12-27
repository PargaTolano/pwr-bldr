import type { PublicProfile } from "@pwr-bldr/shared";
import { toast } from "sonner";
import { profilePath } from "../../lib/profilePath";
import { Icon } from "../Icon";
import { Avatar } from "../ui/avatar";
import { Badge } from "../ui/badge";
import { Button } from "../ui/button";
import { Rating } from "../ui/rating";
import { RequestButton } from "./RequestButton";

const count = (n: number, one: string) => `${n.toLocaleString("en-US")} ${one}${n === 1 ? "" : "s"}`;
const joined = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", year: "numeric" });

async function share(handle: string) {
  try {
    await navigator.clipboard.writeText(new URL(profilePath(handle), window.location.origin).href);
    toast.success("Profile link copied.");
  } catch {
    toast.error("We could not copy the link. Copy it from the address bar.");
  }
}

/** Who this is, and what can be done here (design "Profile header", nodes 10070 and 10377). */
export function ProfileHeader({ profile }: { profile: PublicProfile }) {
  const { handle, displayName, coach } = profile;
  const average = profile.reviews?.average ?? null;
  const actions = (
    <div data-slot="profile-actions" className="flex flex-col gap-2">
      <RequestButton profile={profile} />
      <Button variant="secondary" className="w-full" onClick={() => void share(handle)}>
        <Icon.Copy />
        Share profile
      </Button>
    </div>
  );
  return (
    <header
      data-slot="profile-header"
      className="flex flex-col gap-4 rounded-lg border border-border-color bg-surface p-4 lg:flex-row lg:items-start lg:gap-6 lg:p-6"
    >
      <Avatar
        src={profile.pictureUrl}
        handle={handle}
        data-slot="profile-picture"
        className="size-18 border-2 border-border-color bg-secondary text-h2 lg:size-24 lg:text-display"
      />
      <div className="flex min-w-0 flex-col gap-2 lg:flex-1">
        <div className="flex min-w-0 flex-col">
          <h1 className="text-h1 wrap-anywhere text-text">{displayName ?? handle}</h1>
          {(displayName || coach) && (
            <div className="flex min-w-0 items-center gap-2">
              {displayName && <span className="min-w-0 text-body-lg wrap-anywhere text-text-muted">{handle}</span>}
              {coach && (
                <Badge tone="success" className="px-2">
                  Coach
                </Badge>
              )}
            </div>
          )}
        </div>
        {profile.bio && <p className="text-body wrap-anywhere text-text">{profile.bio}</p>}
        <ul className="flex flex-wrap items-center gap-x-3 gap-y-1 text-body-sm text-text-muted lg:gap-x-4">
          {coach && <li>{count(coach.activeTrainees, "active trainee")}</li>}
          <li>{count(profile.publicPrograms, "public program")}</li>
          <li>Joined {joined(profile.joinedAt)}</li>
        </ul>
      </div>
      {average === null ? (
        <div className="shrink-0 lg:w-55">{actions}</div>
      ) : (
        <div data-slot="rating-summary" className="flex shrink-0 flex-col gap-2 rounded-md border border-border-color bg-surface-sunken p-4 lg:w-55">
          <h2 className="text-caption text-text-muted uppercase">Coach rating</h2>
          <div className="flex items-center gap-2">
            <span aria-hidden="true" className="text-h1 text-text">
              {average.toFixed(1)}
            </span>
            <Rating value={average} />
          </div>
          <p className="text-body-sm text-text-muted">from {count(profile.reviews!.count, "trainee review")}</p>
          <div className="pt-2">{actions}</div>
        </div>
      )}
    </header>
  );
}
