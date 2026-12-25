# Data Model: Feature 008

Migration `0007_auth_profiles` (schema `public`). The schema `auth` belongs to Supabase Auth and is
never read or written by our code.

## User (changed)

| Field | Type | Notes |
|---|---|---|
| `id`, `createdAt`, `updatedAt`, `deletedAt` | unchanged | `id` equals the user id in Supabase Auth |
| `email` | text, unique | Mirror of Auth's confirmed email, lower case |
| `phone` | text, unique, null | Mirror of Auth's confirmed phone, in E.164 with "+". Kept when the account is deleted |
| `passwordHash` | text, **now nullable** | Only for users not moved yet; null for new users and after the move |
| `authLinkedAt` | timestamptz, null | Set when the user exists in Auth |
| `handle` | text, not null | Without "@"; unique index on `lower("handle")` |
| `handleChangedAt` | timestamptz, null | Null until the user changes it |
| `displayName` | varchar(50), null | Empty is stored as null |
| `bio` | varchar(160), null | |
| `picture` | text, null | File name in `/uploads/profiles/<id>/` |
| `showReviews` | boolean, default true | "Show coaching reviews" |
| `featurePrograms` | boolean, default true | "Feature public Hub programs" |
| `acceptTrainees` | boolean, default false | "Accept new trainees" |
| `primaryMethod` | enum `SignInMethod` (`EMAIL`, `GOOGLE`), default `EMAIL` | |
| `hasPassword` | boolean, default true | |
| `passwordChangedAt` | timestamptz, null | Null means unknown |
| `googleSub` | text, unique, null | Google account id while linked |

Factors and recovery codes live only in Auth and are read from it.

**Rules**

- At least one of `hasPassword` and `googleSub` is present for every active user (FR-048).
- New handle: `^[A-Za-z0-9._-]{3,30}$`, and `handleChangedAt` null or at least 30 days ago. A save with
  the same handle skips both checks. Changing only letter case counts as a change.
- Uniqueness of handle, email and phone covers deleted accounts (FR-015, R-14).

**First handle**: the email before the last "@". If taken ignoring case, add the lowest free number
from 2. In the migration, oldest `createdAt` first, then `id`.

## Program (unchanged by `0007`)

A coach's read only access after a trainee deletes their account comes from feature 009: the share
ends with `TRAINEE_DELETED`, and `FORMER_COACH` is derived from it.

## TwoFactorRemoval (new)

| Field | Type | Notes |
|---|---|---|
| `id` | uuid | |
| `userId` | uuid, FK User | |
| `confirmTokenHash` | char(64), unique | SHA-256 of the link token |
| `confirmExpiresAt` | timestamptz | 1 hour after the request |
| `confirmedAt` | timestamptz, null | |
| `removeAt` | timestamptz, null | `confirmedAt` + 7 days |
| `cancelTokenHash` | char(64), unique, null | |
| `cancelledAt`, `completedAt` | timestamptz, null | |

Partial unique index on `userId` where confirmed, not cancelled and not completed: one pending removal
per user.

## Session (removed)

The table `session` is dropped. Sessions live in Supabase Auth.

## State transitions

**Registration**: requested (Auth only, unconfirmed) → confirmed (our `User` row is created) →
deleted (`deletedAt`, blocked in Auth). Requesting again replaces an unconfirmed one.

**Move of an existing user**: not linked → linked (`authLinkedAt`). A failure stays not linked and is
tried on the next run. When all are linked, `passwordHash` is cleared for all.

**Two-factor removal**: requested → confirmed (wait) → completed, or cancelled. Expired requests are
ignored. Deleting the account cancels it.

**Coached copy when an account is deleted**

| Who deletes | Owner after | Active trainee share | End reason (009) | History |
|---|---|---|---|---|
| Coach | trainee | revoked | `COACH_DELETED` | one transfer entry (R-08) |
| Trainee | trainee (deleted) | revoked | `TRAINEE_DELETED` | one transfer entry (R-08) |

Other shares are not changed (FR-085).

## Program roles

`ProgramRole` has `FORMER_COACH` (from 009): may view, may not edit, give feedback, copy or share. It applies
when the caller coached the copy and that coaching ended because the trainee deleted their account.

| Role | View | Edit | Feedback | Copy | Share |
|---|---|---|---|---|---|
| OWNER | ✓ | ✓ | ✓ | ✓ | ✓ |
| FULL | ✓ | ✓ | ✓ | ✓ | |
| VIEW_COPY | ✓ | | | ✓ | |
| TRAINEE | ✓ | | ✓ | | |
| FORMER_COACH | ✓ | | | | |

When the owner of a program is deleted, nobody holds OWNER, so its sharing cannot change.

## Cookies

| Name | Content | Life |
|---|---|---|
| `pb_access`, `pb_refresh` | Tokens of the session | 7 days, renewed with use |
| `pb_recovery` | Recovery session and its end, signed | until 1 hour after the email or text |
| `pb_google` | State, nonce, PKCE verifier, purpose and return path, signed | 10 minutes |
| `pb_confirm` | One confirmed action for one session, signed | 5 minutes, single use |

All are httpOnly, SameSite=Lax, path `/api`, and Secure in production or when `APP_URL` is HTTPS (R19).
