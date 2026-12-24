import {
  BIO_MAX,
  DISPLAY_NAME_MAX,
  HANDLE_RULE,
  NEW_HANDLE,
  type Profile,
  type ProfileData,
  profileInput,
} from "@pwr-bldr/shared";
import { type FormEvent, useState } from "react";
import { Link } from "react-router";
import { useProfile, useUpdateProfile } from "../api/account";
import { useMe } from "../api/auth";
import { ApiError } from "../api/client";
import { PageHeader } from "../components/account/PageHeader";
import { PictureField } from "../components/account/PictureField";
import { SettingsCard } from "../components/account/SettingsCard";
import { ToggleRow } from "../components/account/ToggleRow";
import { Field } from "../components/Field";
import { Icon } from "../components/Icon";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Skeleton, SkeletonRegion } from "../components/ui/skeleton";
import { Textarea } from "../components/ui/textarea";
import { UnsavedChangesGuard } from "../components/UnsavedChangesGuard";
import { friendlyMessage } from "../lib/errorMessages";

type Errors = Partial<Record<"handle" | "displayName" | "bio" | "picture", string>>;

const valuesOf = (profile: Profile): ProfileData => ({
  handle: profile.handle,
  displayName: profile.displayName ?? "",
  bio: profile.bio ?? "",
  showReviews: profile.showReviews,
  featurePrograms: profile.featurePrograms,
  acceptTrainees: profile.acceptTrainees,
  removePicture: false,
});

const firstOf = (errors: Record<string, string[] | undefined> = {}): Errors =>
  Object.fromEntries(Object.entries(errors).map(([field, messages]) => [field, messages?.[0]]));

/** Account settings, Profile (008 US4). Everything is stored by one "Save changes" (FR-021). */
export function ProfileSettings() {
  const query = useProfile();
  const me = useMe();

  return (
    <>
      <PageHeader title="Profile" summary="How you appear to trainees and on the Hub.">
        <Button variant="secondary" asChild>
          {/* The page itself is the hub feature's (FR-022). */}
          <Link to={`/@${me.data?.handle ?? ""}`}>
            <Icon.User />
            View public profile
          </Link>
        </Button>
      </PageHeader>
      {query.isPending && (
        <SkeletonRegion className="flex flex-col gap-5 md:gap-6">
          <Skeleton className="h-[580px] md:h-114" />
          <Skeleton className="h-[341px] md:h-[305px]" />
        </SkeletonRegion>
      )}
      {query.isError && (
        <p role="alert" className="text-body text-danger">
          {friendlyMessage(query.error, "load your profile")}
        </p>
      )}
      {query.data && <ProfileForm profile={query.data} />}
    </>
  );
}

function ProfileForm({ profile }: { profile: Profile }) {
  const update = useUpdateProfile();
  const [values, setValues] = useState(() => valuesOf(profile));
  const [picture, setPicture] = useState<File | null>(null);
  const [errors, setErrors] = useState<Errors>({});

  const saved = valuesOf(profile);
  const dirty = !!picture || (Object.keys(saved) as (keyof ProfileData)[]).some((key) => values[key] !== saved[key]);
  const change = (next: Partial<ProfileData>) => {
    setValues((now) => ({ ...now, ...next }));
    setErrors((now) => ({ ...now, ...Object.fromEntries(Object.keys(next).map((key) => [key, undefined])) }));
  };

  const reset = (to: Profile) => {
    setValues(valuesOf(to));
    setPicture(null);
    setErrors({});
    update.reset();
  };

  const save = (event: FormEvent) => {
    event.preventDefault();
    const parsed = profileInput.safeParse(values);
    const found = parsed.success ? {} : firstOf(parsed.error.flatten().fieldErrors);
    if (values.handle !== profile.handle && !NEW_HANDLE.test(values.handle)) found.handle = HANDLE_RULE;
    setErrors(found);
    if (Object.keys(found).length) return;
    update.mutate(
      { data: values, picture },
      {
        onSuccess: reset,
        onError: (error) => setErrors(firstOf(error instanceof ApiError ? error.fieldErrors : undefined)),
      },
    );
  };

  const locked = profile.handleChangeableAt;
  const failed = update.error && !(update.error instanceof ApiError && update.error.fieldErrors);

  return (
    <form noValidate onSubmit={save} className="flex flex-col gap-5 md:gap-6">
      <UnsavedChangesGuard dirty={dirty} />
      <SettingsCard
        slot="card-profile"
        title="Public profile"
        description="Shown on your profile page, program cards and coaching reviews."
        className="gap-4 p-4 md:gap-5 md:p-6"
      >
        <PictureField
          handle={profile.handle}
          saved={profile.pictureUrl}
          chosen={picture}
          removed={values.removePicture}
          error={errors.picture}
          onChoose={(file) => {
            setPicture(file);
            change({ removePicture: false });
          }}
          onRemove={() => {
            setPicture(null);
            change({ removePicture: !!profile.pictureUrl });
          }}
          onError={(picture) => setErrors((now) => ({ ...now, picture }))}
        />
        <div className="grid gap-4 md:grid-cols-2">
          <Field label="Handle" error={errors.handle}>
            {(props) => (
              <Input
                {...props}
                value={`@${values.handle}`}
                readOnly={!!locked}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                onChange={(event) => change({ handle: event.target.value.replace(/^@/, "") })}
              />
            )}
          </Field>
          <Field label="Display name" error={errors.displayName}>
            {(props) => (
              <Input
                {...props}
                value={values.displayName}
                maxLength={DISPLAY_NAME_MAX}
                autoComplete="nickname"
                onChange={(event) => change({ displayName: event.target.value })}
              />
            )}
          </Field>
        </div>
        <p className="text-body-sm wrap-anywhere text-text-muted">
          Your public URL is {window.location.host}/@{values.handle}. Handles are unique and can be changed once every
          30 days.
          {locked &&
            ` You can change your handle again on ${new Date(locked).toLocaleDateString("en-US", { dateStyle: "long", timeZone: "UTC" })}.`}
        </p>
        <Field label="Bio" error={errors.bio}>
          {(props) => (
            <div className="flex flex-col gap-2">
              <Textarea
                {...props}
                value={values.bio}
                maxLength={BIO_MAX}
                className="h-22 field-sizing-fixed resize-none py-3"
                onChange={(event) => change({ bio: event.target.value })}
              />
              <p className="text-caption text-text-muted">
                {[...values.bio].length} / {BIO_MAX}
              </p>
            </div>
          )}
        </Field>
      </SettingsCard>
      <SettingsCard
        slot="card-coaching"
        title="Coaching & Hub"
        description="Control what visitors see on your public profile."
        className="px-4 pt-4 pb-1 *:first:pb-4 md:px-6 md:pt-6 md:pb-2"
      >
        <ToggleRow
          title="Show coaching reviews"
          description="Display your star rating and written reviews from trainees you coach."
          checked={values.showReviews}
          onChange={(showReviews) => change({ showReviews })}
        />
        <ToggleRow
          title="Feature public Hub programs"
          description="List your public programs on your profile, ordered by how many people copied them."
          checked={values.featurePrograms}
          onChange={(featurePrograms) => change({ featurePrograms })}
        />
        <ToggleRow
          title="Accept new trainees"
          description="Show a “Request coaching” button on your public profile."
          checked={values.acceptTrainees}
          onChange={(acceptTrainees) => change({ acceptTrainees })}
        />
      </SettingsCard>
      {failed && (
        <p role="alert" className="text-body text-danger">
          {friendlyMessage(update.error, "save your profile")}
        </p>
      )}
      <div data-slot="form-footer" className="flex justify-end gap-2 max-md:*:flex-1">
        <Button variant="ghost" disabled={!dirty || update.isPending} onClick={() => reset(profile)}>
          Cancel
        </Button>
        <Button type="submit" disabled={!dirty || update.isPending}>
          Save changes
        </Button>
      </div>
    </form>
  );
}
