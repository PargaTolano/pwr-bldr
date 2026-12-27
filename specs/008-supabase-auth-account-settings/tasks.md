---

description: "Task list for feature 008: Supabase authentication, account settings and loading skeletons"
---

# Tasks: Supabase Authentication, Account Settings and Loading Skeletons

**Input**: Design documents from `/specs/008-supabase-auth-account-settings/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, contracts/ui.md,
quickstart.md

**Tests**: Included. The spec requires the visual check to be built first and to fail first (FR-076),
and the constitution requires tests for every testable domain rule. In each story, tests come first
and must fail before the implementation.

**Organization**: Tasks are grouped by user story, in the priority order of spec.md.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story from spec.md (US1–US9)
- "R7" and similar point to research.md. Request and answer shapes are in contracts/api.md

## Path Conventions

pnpm monorepo: `apps/api`, `apps/web`, `packages/shared`, `prisma/`, `docker/`. Paths are from the
repository root. Everything runs in Docker Compose (R-01).

**Shared files**: `apps/api/src/modules/users/service.ts` and `routes.ts`,
`apps/web/src/routes.tsx`, and `packages/shared/src/schemas/auth.ts` and `account.ts` are changed by
several stories. Two tasks that touch the same one are never done at the same time.

**Code rule**: application code never reads or writes the `auth` schema (R4). Only test and visual
seed code may.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: The visual check, written first so it fails on today's app, and the new services.

- [X] T001 Add dependencies: `nodemailer`, `image-size`, `libphonenumber-js`, `jose` (and `@types/nodemailer`) to `apps/api/package.json`, `libphonenumber-js` to `packages/shared/package.json`, `@simplewebauthn/browser` to `apps/web/package.json`; update `pnpm-lock.yaml`
- [X] T002 [P] Dump the 24 frames of the spec's Design Reference with figcraft `get_node` (depth 14; ids: Profile 9105/9222, Security 9317/9528, reset by email 9773/9946, by text 9829/10002, success 9901, expired 9908, session check 10867/11018, program list 11140/11289, program 11411/12116, trainee list 14343/14472, profile loading 15187/15305, security loading 15402/15599, dialogs 15989 and 16066) and write `apps/web/tests/visual/extract-targets008.ts` and `apps/web/tests/visual/targets.008.json`. Leave out Billing, the workspace switcher and the Hub link
- [X] T003 [P] Create `apps/web/tests/visual/accepted.008.json` with the entries of contracts/ui.md "Accepted differences". The success frame without a device count is "proposed", the others "accepted"
- [X] T004 [P] Create `apps/web/tests/visual/scenes008.ts`: the 24 frames at 1440 and 390 px with clock 2026-12-20 UTC; loading frames hold the response back; the time left on the reset screen comes from a rewritten `expiresAt` in the intercepted answer. Add the undrawn surfaces listed in the spec for review by eye (FR-077)
- [X] T005 [P] Create `apps/web/tests/visual/seed008.ts` with the drawn data: `@coach`, `coach@example.com`, "Coach Rivera", a 104 character bio, a phone ending in 4821, authenticator app, text message, and 8 of 10 recovery codes left. Set `passwordChangedAt` with SQL
- [X] T006 Add feature 008 to `apps/web/tests/visual/run.ts`, `visual:008` to `package.json` (Compose project `pwr-bldr-visual-008`) and a section to `apps/web/tests/visual/README.md`. Run it and confirm that every frame fails and the exit code is not 0 (FR-076)
- [X] T007 Create `docker/auth-setup.sql` and the one-shot service `auth-setup` in `docker/docker-compose.yml`: create schema `auth` and role `postgres` (NOLOGIN) when missing, safe to run again on existing volumes (R4)
- [X] T008 Add services to `docker/docker-compose.yml`. `auth`: `supabase/gotrue:v2.200.0`, after `auth-setup`, no public port, `DATABASE_URL` with `search_path=auth`, `GOTRUE_JWT_ADMIN_ROLES=service_role`, `GOTRUE_MAILER_OTP_EXP=3600`, `GOTRUE_SMS_OTP_EXP=3600`, `GOTRUE_MAILER_OTP_LENGTH=6`, `GOTRUE_MAILER_SECURE_EMAIL_CHANGE_ENABLED=false`, `GOTRUE_PASSWORD_MIN_LENGTH=12`, `GOTRUE_SESSIONS_INACTIVITY_TIMEOUT=168h`, `GOTRUE_SECURITY_REFRESH_TOKEN_REUSE_INTERVAL=10`, `GOTRUE_SECURITY_MANUAL_LINKING_ENABLED=true`, `GOTRUE_RATE_LIMIT_SMS_SENT` raised (the default is 30 per hour for the whole server), `GOTRUE_MFA_*` enroll and verify on for web authn and recovery codes, `GOTRUE_WEBAUTHN_RP_ID`, `_RP_DISPLAY_NAME` and `_RP_ORIGINS`, and Google, phone and phone MFA switched by `GOOGLE_ENABLED` and `SMS_ENABLED` (default false, FR-024). `mail`: `axllent/mailpit:v1.35.1`, inbox on port 8025. `api`: `SUPABASE_AUTH_URL`, `SUPABASE_SERVICE_KEY`, SMTP and app address variables, and wait for `auth`
- [X] T009 Add profile `test` to `docker/docker-compose.yml`: `auth-setup` also creates database `pwr_bldr_test`; `auth-test` uses it, with Google and texts on, short send intervals, and `GOTRUE_HOOK_SEND_SMS_URI` set to a Postgres function that stores each text in a table; `test` runs the suites with `auth-test` and `mail` (R18). Prove the hook works for a phone code and a second step code before writing tests on it
- [X] T010 Update `docker/docker-compose.visual.yml`: no public ports for `mail`, the same text hook, so `apps/web/tests/visual/seed008.ts` can read codes, and Google and texts switched on with dummy credentials, so Security shows its buttons as drawn

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: Data, the Auth client, the session check and password login, which every story needs.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete, except US9's app screens
(T097 to T100), which only need T022.

- [X] T011 [P] Write tests for migration `0007` in `apps/api/tests/migration0007.test.ts`, with the separate schema approach of `migration.test.ts`: a handle is the email before the last "@"; collisions ignoring case go to the oldest `createdAt`, others get the lowest free number from 2 that no other user has or will get; handles outside the new limits are kept; ids do not change; table `session` is gone (FR-015, FR-017, FR-040)
- [X] T012 Change `prisma/schema.prisma` and write `prisma/migrations/0007_auth_profiles/migration.sql` as data-model.md says. `User`: `passwordHash` nullable, `authLinkedAt` null, `phone` text unique null, `handle` text not null with a unique index on `lower("handle")`, `handleChangedAt` null, `displayName` varchar(50) null, `bio` varchar(160) null, `picture` null, `showReviews` default true, `featurePrograms` default true, `acceptTrainees` default false, `primaryMethod` enum `EMAIL`/`GOOGLE` default `EMAIL`, `hasPassword` default true, `passwordChangedAt` null, `googleSub` unique null. Table `TwoFactorRemoval`, with a partial unique index for one pending removal per user. Drop `session`. Every user gets a profile with this migration (FR-012)
- [X] T013 [P] Write `packages/shared/src/schemas/auth.ts` and its tests in `packages/shared/tests/auth.test.ts`: new password with at least 12 characters, one number or symbol and at most 72 bytes (not characters), and a function that returns each requirement with whether it is met (FR-032, FR-035); login accepts any old password up to 128 characters (FR-034); `SessionUser` and `SecondStep` types
- [X] T014 [P] Create `apps/api/src/lib/supabase/client.ts`: a typed `fetch` client for the Auth routes the features need (admin users and factors, generate_link, verify, token, user, otp, factors, recovery codes, identities, logout), sending `apikey` as well as `Authorization` (hosted projects expect it), with Auth's `error_code` kept on failures and no tokens in logs
- [X] T015 [P] Create `apps/api/src/lib/supabase/cookies.ts`: the five cookies of data-model.md, httpOnly, SameSite=Lax, path `/api`, Secure in production, with signing by `SESSION_SECRET`; tests in `apps/api/tests/cookies.test.ts`
- [X] T016 [P] Create `apps/api/src/lib/security/limits.ts`: in-memory counters: 5 wrong codes in 15 minutes, one message per 60 seconds and 5 per hour, visible by typed address and silent by account; and the password delay by typed email plus caller address, from the third wrong one, 1 second doubling to 30, never a block (R16, FR-069, FR-086). Trust one proxy hop in `apps/api/src/app.ts` and forward the address in `apps/web/vite.config.ts`. Tests in `apps/api/tests/limits.test.ts`, including that another address is not delayed
- [X] T017 [P] Create `apps/api/src/lib/mail/mailer.ts` and `apps/api/src/lib/mail/messages.ts`: `nodemailer` over SMTP, and one plain layout for all emails. Alerts say what changed, when, and what to do if it was not the user, and never contain passwords, codes or a full phone number; a failed alert is logged and never undoes the change (FR-083); tests in `apps/api/tests/messages.test.ts`
- [X] T018 Extend `apps/api/src/middleware/errorHandler.ts` with the optional `code` and with 429 plus `retryAfter`, as in contracts/api.md; keep the current shape for all other errors
- [X] T019 Replace the session in `apps/api/src/middleware/requireAuth.ts` and `apps/api/src/app.ts`: `GET /user` in Auth on each request, one shared refresh per token, then our `User` with `deletedAt` null, then the `aal` check with `second_step_required`; copy the email and phone from Auth when they differ; keep `userId(req)` for the other modules. If Auth cannot be reached, fail with a friendly error, never let the request in (R3, FR-023, FR-028). Delete `apps/api/src/middleware/session.ts` and remove `express-session` and `connect-pg-simple` from `apps/api/package.json`
- [X] T020 Implement login, logout and me in `apps/api/src/modules/users/service.ts`, `routes.ts` and `schema.ts`: unknown email, wrong password and deleted account (Auth answers `user_banned`) give the same 401; `email_not_confirmed` only after a right password; the password delay applies the same to known and unknown emails (FR-086); a user with a verified factor gets `secondStep`; `SessionUser` includes handle, display name and picture
- [X] T021 Update `apps/api/tests/helpers.ts`: `loggedIn()` creates a confirmed user through the admin route plus our row, then logs in; `reset()` also empties Auth's users and the text table. Replace the password used across `apps/api/tests/`. All existing API suites must pass, except the registration tests of `auth.test.ts`, which T031 rewrites
- [X] T022 [P] Create `apps/web/src/components/ui/skeleton.tsx` with `Skeleton` and `SkeletonRegion`, moving the block out of `apps/web/src/components/progress/ProgressDashboard.tsx` with no visual change (FR-002, FR-005, FR-007); tests in `apps/web/tests/skeleton.test.tsx` for `aria-busy`, hidden blocks and reduced motion
- [X] T023 [P] Update `apps/web/src/api/client.ts` (`code` and `retryAfter` on `ApiError`) and `apps/web/src/lib/errorMessages.ts` with the wording of contracts/ui.md

**Checkpoint**: A user created by the test helper can log in, and every existing suite passes except the registration tests (T031, T036).

---

## Phase 3: User Story 1 - Existing users keep their account (Priority: P1) 🎯 MVP

**Goal**: Every existing user is moved to Supabase Auth with the same id, password and data.

**Independent Test**: Quickstart section 3 on a copy of a database with active, deleted, coach and
trainee users.

### Tests for User Story 1

- [X] T024 [P] [US1] Write `apps/api/tests/moveUsers.test.ts`: old passwords, short and 120 characters long, log in; programs, shares, coaching, exercises and history are unchanged; deleted users are blocked and their email stays reserved; a second run changes nothing and keeps a password changed since; two emails equal ignoring case both fail; an email used in Auth by a different id fails; one failure does not stop the others; hashes stay while anyone is not linked and are cleared for all when everyone is (FR-036 to FR-043, SC-001, SC-002)
- [X] T025 [P] [US1] Add to `apps/api/tests/auth.test.ts`: a failed user gets `account_not_moved` with the right password, and the usual 401 with a wrong one (FR-084)

### Implementation for User Story 1

- [X] T026 [US1] Create `prisma/moveUsersToSupabase.ts` as R13 describes: per user without `authLinkedAt`, create in Auth with the same id, hash and confirmed email, blocked when deleted; on "already exists" accept only the same id and email; print moved, already linked and failed, with user id and reason; exit 0 when some users fail; block deleted users that are not blocked yet; clear `passwordHash` only when nobody is left
- [X] T027 [US1] Run it in the `api` command of `docker/docker-compose.yml`, after `backfillPerformedAt.ts` and before the start
- [X] T028 [US1] In `login` in `apps/api/src/modules/users/service.ts`, check a user without `authLinkedAt` against the old hash only to choose the message (FR-084)
- [X] T029 [US1] Show the "account needs attention" message in `apps/web/src/components/AuthForm.tsx`; test in `apps/web/tests/session.test.tsx`
- [X] T030 [US1] Validate quickstart.md section 3 on a separate Compose project with a database made by the previous version, never on the user's own development data; record the result in `specs/008-supabase-auth-account-settings/quickstart.md`

**Checkpoint**: Nobody loses access. New users still cannot register.

---

## Phase 4: User Story 2 - Register, log in and stay signed in (Priority: P1) 🎯 MVP

**Goal**: Registration with email confirmation, login, logout, and signing in again while editing.

**Independent Test**: On a fresh setup with no external credentials, register, confirm from the inbox,
log out, log in, and let a session end while editing a program.

### Tests for User Story 2

- [X] T031 [P] [US2] Rewrite the registration part of `apps/api/tests/auth.test.ts`: R-14 for active and deleted emails in any letter case; no access before confirming; the link works once and a newer one replaces it; registering again replaces the unconfirmed user and its password; resend always answers the same; the first handle follows the rule; two registrations that need the same handle both succeed (FR-017, FR-030, FR-031)
- [X] T032 [P] [US2] Write `apps/api/tests/breach.test.ts` with the remote call replaced: a known password is refused; an error or 2 seconds without answer accepts it; only the first 5 characters of the SHA-1 leave the system (FR-033)
- [X] T033 [P] [US2] Extend `apps/api/tests/protectedRoutes.test.ts`: 0 routes answer to an ended session, a deleted account, an `aal1` session of a user with two-factor, or when Auth is down (FR-028, SC-006)
- [X] T034 [P] [US2] Extend `apps/web/tests/session.test.tsx` and `apps/web/tests/routeGuard.test.tsx`: "Check your email" with countdown, expired link, requirements list, disabled buttons with visible reason, and a draft kept and saved after logging in again (FR-026, FR-029, SC-009)

### Implementation for User Story 2

- [X] T035 [P] [US2] Create `apps/api/src/lib/security/breach.ts` (R9)
- [X] T036 [US2] Implement `GET /auth/config`, `POST /auth/register`, `/auth/register/resend` and `/auth/confirm` in `apps/api/src/modules/users/service.ts` and `routes.ts` (R6): check our table first, replace an unconfirmed Auth user, send the link with our mailer, create our `User` row with its handle on confirmation, and create a missing row on the next request in `apps/api/src/middleware/requireAuth.ts`
- [X] T037 [P] [US2] Create `apps/web/src/components/auth/AuthCard.tsx` and `apps/web/src/components/auth/PasswordFields.tsx`: the centred card and the new password fields of the reset frames, with strength bar and requirement list; the breach line stays unknown until the form is sent
- [X] T038 [P] [US2] Create `apps/web/src/components/auth/ServiceButton.tsx`: a button with `aria-disabled` and a visible explanation when Google or texts are not configured (FR-026)
- [X] T039 [US2] Update `apps/web/src/api/auth.ts`, `apps/web/src/components/AuthForm.tsx`, `apps/web/src/components/AuthPage.tsx`, `apps/web/src/routes/Login.tsx` and `apps/web/src/routes/Signup.tsx`: registration leads to "Check your email" instead of the app; unconfirmed login offers a new link; "Continue with Google" is drawn disabled until US5
- [X] T040 [US2] Create `apps/web/src/routes/CheckEmail.tsx` and `apps/web/src/routes/ConfirmEmail.tsx` and add them to `apps/web/src/routes.tsx`; the token leaves the address bar after it is read
- [X] T041 [US2] Check `apps/web/src/components/ReauthDialog.tsx` in `ProgramDetail.tsx` and `CreateExerciseDialog.tsx` with the new session; the page stays mounted and the save is repeated
- [X] T042 [US2] Update `apps/web/tests/visual/seed.ts` to register, read the link from the inbox and confirm, so the 006 and 007 suites can still create their users

**Checkpoint**: MVP. Phases 1 to 4 can reach `main` together; no task possible before is lost.

---

## Phase 5: User Story 3 - Recover a forgotten password (Priority: P1)

**Goal**: A new password by email link or text code, ending signed in.

**Independent Test**: Request a link, open it from the inbox, set a password and check the other
sessions. Repeat with a used link, an expired one, an unknown email and a text code.

### Tests for User Story 3

- [X] T043 [P] [US3] Write `apps/api/tests/recovery.test.ts`: same 202 for active, unknown, deleted and not moved accounts, with an email only for the active one; link used, replaced or older than 1 hour gives `link_expired`; every other session ends; one confirmation email and no second alert; text code by phone and by typed email, with the same answer when wrong and when unknown; no new user is ever created by a text; a user without password gets one; nothing is sent to a deleted account's phone; reaching a limit through an email never shows on its phone, nor the other way round; limits (FR-061 to FR-066, FR-068, FR-069, SC-007)
- [X] T044 [P] [US3] Write `apps/web/tests/recovery.test.tsx`: neutral text, countdown, time left, expired screen with a new request, phone digits shown only when a number was typed, success actions

### Implementation for User Story 3

- [X] T045 [US3] Add recovery schemas (email or phone, E.164 through `libphonenumber-js`) to `packages/shared/src/schemas/auth.ts`
- [X] T046 [US3] Implement `POST` and `GET /auth/recovery`, `/auth/recovery/open`, `/auth/recovery/password` and `/auth/recovery/sms` in `apps/api/src/modules/users/service.ts` and `routes.ts` (R10): answer first and work afterwards; find the account in our `User` by email or `phone` and send only when it is active; the recovery session lives only in `pb_recovery`; set `hasPassword` and `passwordChangedAt`; add the missing email identity (R8)
- [X] T047 [P] [US3] Create `apps/web/src/components/auth/CodeInput.tsx`: one input drawn as 6 boxes, `autocomplete="one-time-code"`, paste, and `apps/web/src/components/auth/ResendCountdown.tsx` (60 seconds)
- [X] T048 [US3] Create `apps/web/src/routes/ForgotPassword.tsx`, `ResetPassword.tsx`, `ResetPasswordCode.tsx` and `ResetPasswordDone.tsx`, with "This link has expired" and the line "All your other devices will be signed out.", and add them to `apps/web/src/routes.tsx` and `apps/web/src/api/auth.ts`; add "Forgot password?" to `apps/web/src/routes/Login.tsx`
- [X] T049 [US3] Run `pnpm visual:008` for the six reset frames and fix every difference in `apps/web/src/routes/` and `apps/web/src/components/auth/`

**Checkpoint**: All P1 stories work.

---

## Phase 6: User Story 4 - Edit my profile in account settings (Priority: P2)

**Goal**: Account settings with its own sidenav, and the Profile screen.

**Independent Test**: Open account settings at both widths, change every field, save, and check the
session bar, trainee list and trainee dashboard.

### Tests for User Story 4

- [X] T050 [P] [US4] Write `apps/api/tests/profile.test.ts`: handle taken ignoring case and by deleted accounts; 30-day limit with date; the first handle does not count; saving an old handle outside the limits unchanged works; two users saving the same handle at once; picture of 200 × 200 px, over 5 MB or of another type refused with the reason; all or nothing, with the old picture kept on failure; no contact details in the profile answer (FR-013 to FR-021, FR-054)
- [X] T051 [P] [US4] Write `apps/web/tests/profile.test.tsx`: Cancel restores everything, picture included; bio counter; field errors; leaving with changes warns; the session bar changes after saving
- [X] T052 [P] [US4] Extend `apps/web/tests/sidenav.test.tsx` and `apps/web/tests/touchTargets.test.tsx`: the profile row opens account settings, "Back to app" opens the program list, mobile tabs and drawer (FR-008 to FR-011)

### Implementation for User Story 4

- [X] T053 [US4] Create the profile schema in `packages/shared/src/schemas/account.ts`: a new handle matches `^[A-Za-z0-9._-]{3,30}$`; display name optional, up to 50 characters; bio optional, up to 160 characters; three switches; `removePicture`
- [X] T054 [US4] Extend `apps/api/src/lib/uploads/images.ts` for `/uploads/profiles/<userId>/`: PNG or JPG by first bytes, at least 256 × 256 px with `image-size`, up to 5 MB, random name, old file removed only after the row is saved (R17); allow the upload in `apps/api/src/middleware/requireJson.ts` only for `PUT /api/account/profile` with `X-Requested-With: pwr-bldr`
- [X] T055 [US4] Implement `GET` and `PUT /account/profile` and the picture route in `apps/api/src/modules/users/service.ts`, `routes.ts` and `apps/api/src/app.ts`
- [X] T056 [US4] Use the stored handle and `pictureUrl` in `apps/api/src/modules/coaching/service.ts`, `packages/shared/src/schemas/progress.ts`, `apps/web/src/components/shell/SessionBar.tsx`, `apps/web/src/components/trainees/parts.tsx` and `apps/web/src/lib/handle.ts`. Remove `handleFromEmail` from the web and the shared package; the rule for first handles stays in the API. Update the affected tests (FR-018)
- [X] T057 [US4] Create `apps/web/src/components/account/AccountShell.tsx`, reusing `Sidenav`, `NavItem`, `NavDrawer`, `MobileTopBar` and `SessionBar` from `apps/web/src/components/shell/`, and add `/account`, `/account/profile` and `/account/security` to `apps/web/src/routes.tsx`
- [X] T058 [US4] Create `apps/web/src/routes/ProfileSettings.tsx`, its parts in `apps/web/src/components/account/` and `apps/web/src/api/account.ts`: preview, picture, fields, switches, "Save changes" and "Cancel", "View public profile" to `/@<handle>` (FR-022; the address of the hub feature's FR-050), and `UnsavedChangesGuard`
- [X] T059 [US4] Add the Profile loading arrangement to `apps/web/src/routes/ProfileSettings.tsx`; run `pnpm visual:008` for the four Profile frames and fix every difference

**Checkpoint**: Profiles are complete; the hub feature can use them.

---

## Phase 7: User Story 5 - Manage how I sign in (Priority: P2)

**Goal**: The Security screen, change password, and Google.

**Independent Test**: Change a password with a right and a wrong current one. With Google configured,
link it, sign in with it, unlink it, and try an unlinked account of the same email.

**Depends on**: US4 for the account shell (T057).

### Tests for User Story 5

- [X] T060 [P] [US5] Write `apps/api/tests/password.test.ts`: wrong current password changes nothing; other devices end and this one stays; alert sent; first password needs a `pb_confirm` cookie; breach and length rules (FR-046, FR-066, FR-082)
- [X] T061 [P] [US5] Write `apps/api/tests/google.test.ts` with Google and the Auth grant replaced at the client: every row of the R7 table; unverified email refused; wrong state or nonce refused; `returnTo` outside the app refused; account linked to another user refused; a returned user id that is not the expected one refused; last method not removable; unlinking needs identity confirmation (FR-087); a new account has primary Google and no password; not configured gives `not_configured` (FR-044 to FR-050)
- [X] T062 [P] [US5] Write `apps/web/tests/security.test.tsx`: statuses, "Primary", last change or no date, dialogs, popup sign-in inside `ReauthDialog` with the draft kept

### Implementation for User Story 5

- [X] T063 [US5] Create `apps/api/src/lib/security/confirm.ts`: current password checked by a login in Auth whose extra session ends at once, or a signed `pb_confirm` cookie from Google, valid 5 minutes, once, for one action and one session (R11); tests in `apps/api/tests/confirm.test.ts`
- [X] T064 [US5] Implement `GET /account/security` and `PUT /account/password` in `apps/api/src/modules/users/service.ts` and `routes.ts`, with schemas in `packages/shared/src/schemas/account.ts` and the alert
- [X] T065 [US5] Create `apps/api/src/lib/supabase/google.ts`: address with state, nonce and PKCE, code exchange, and `id_token` check with `jose` (issuer, audience, nonce). Google gets the SHA-256 of the nonce in hexadecimal and Auth the original value (R7); a test in `apps/api/tests/google.test.ts` checks both values
- [X] T066 [US5] Implement `GET /auth/google` and `/auth/google/callback` for login, link and confirm, and `DELETE /account/google`, in `apps/api/src/modules/users/service.ts` and `routes.ts`, following the R7 table; after unlinking, set the current email again in Auth and let the remaining method become primary (R8); alerts for link and unlink
- [X] T067 [P] [US5] Create `apps/web/src/components/auth/GoogleButton.tsx` and `apps/web/src/routes/AuthPopup.tsx`: full page at login, popup in dialogs, and the messages for cancelled, `use_password` and already linked; use it in `Login.tsx`, `Signup.tsx` and `apps/web/src/components/ReauthDialog.tsx`
- [X] T068 [US5] Create `apps/web/src/components/account/ConfirmIdentity.tsx`, `ChangePasswordDialog.tsx` and `SetPasswordDialog.tsx`, with the line about other devices
- [X] T069 [US5] Create `apps/web/src/routes/SecuritySettings.tsx` with every section of the frame and the "Sign-in methods" section working. Buttons of US6 to US8 are added with their stories
- [X] T070 [US5] Do the manual Google pass of quickstart.md section 5. It needs real credentials from the project owner; if there are none, leave this task open and say so in `specs/008-supabase-auth-account-settings/quickstart.md`

**Checkpoint**: Users manage how they sign in.

---

## Phase 8: User Story 6 - Keep my contact details up to date (Priority: P2)

**Goal**: Change email and add or change a phone, each confirmed with a code.

**Independent Test**: Change the email with a right, a wrong and an expired code, and with another
account's email. Repeat for the phone with texts configured.

**Depends on**: US5 for the Security screen and `confirm.ts` (T063, T069).

### Tests for User Story 6

- [X] T071 [P] [US6] Write `apps/api/tests/contact.test.ts`: the email changes only after the code; another account's email refused, deleted and any letter case included; alerts to both addresses; login with the new email; an interruption between Auth and our table repairs itself on the next request; phone stored in `User`, unique, deleted accounts included, and masked to the last 4 digits; wrong code limits; identity confirmation required (FR-051 to FR-053, FR-082, FR-087)
- [X] T072 [P] [US6] Add the email and phone dialogs to `apps/web/tests/security.test.tsx`

### Implementation for User Story 6

- [X] T073 [US6] Implement `POST /account/email`, `/account/email/verify`, `/account/phone` and `/account/phone/verify` in `apps/api/src/modules/users/service.ts` and `routes.ts`, with schemas in `packages/shared/src/schemas/account.ts`; the email code comes from `generate_link` and is sent by our mailer; the phone code by Auth, and the confirmed phone is saved in `User`
- [X] T074 [US6] Create `apps/web/src/components/account/ChangeEmailDialog.tsx` and `ChangePhoneDialog.tsx` with `CodeInput` and `ResendCountdown`, and connect them in `apps/web/src/routes/SecuritySettings.tsx`

**Checkpoint**: Contact details are safe to use for recovery and texts.

---

## Phase 9: User Story 7 - Protect my account with a second step (Priority: P2)

**Goal**: Three two-factor methods, recovery codes, and removal by email after 7 days.

**Independent Test**: Set up each method, log out, and log in with it. Use a recovery code twice, then
remove every method.

**Depends on**: US5 (T063, T069) and US6 for text messages. T080 extends US3.

### Tests for User Story 7

- [X] T075 [P] [US7] Write `apps/api/tests/twoFactor.test.ts`: each method starts only when proven; 10 codes shown once, single use, count goes down, new ones cancel the old; the second step is asked after password and after Google; adding, removing and new codes need identity confirmation; removing the last method cancels the codes; the text number follows a phone change; text without a phone gives `phone_required`; the first method ends other sessions; limits; alerts (FR-055 to FR-058, FR-060, FR-088)
- [X] T076 [P] [US7] Write `apps/api/tests/twoFactorRemoval.test.ts`: only from a right first step; link once and within 1 hour; 7 days; still protected during the wait; asking again keeps the date; cancel from email and Security; after the date, login with password, with Google and recovery have no second step and an email is sent; dropped with the account (FR-079 to FR-081). Deletion has no route before US8, so this checks a deleted account's link; T091 cancels the pending removal
- [X] T077 [P] [US7] Extend `apps/api/tests/recovery.test.ts` and `apps/web/tests/recovery.test.tsx`: the second step comes before the new password is stored, by email and by text (FR-067)
- [X] T078 [P] [US7] Write `apps/web/tests/secondStep.test.tsx`: choice of method, recovery code, unsupported passkeys explained, second step inside `ReauthDialog` with the draft kept, copy and download of codes

### Implementation for User Story 7

- [X] T079 [US7] Implement `GET /auth/second-step`, `/challenge` and `/verify` in `apps/api/src/modules/users/service.ts` and `routes.ts`, for a half session and for `pb_recovery`, with recovery codes
- [X] T080 [US7] Require the second step in `/auth/recovery/password` and `/auth/recovery/sms` in `apps/api/src/modules/users/service.ts`; the text flow sends the password again after it. The API already refuses with `second_step_required`; the visual seed gives the coach two-factor, so the reset-success scene must pass it
- [X] T081 [US7] Implement `POST /account/two-factor`, `/account/two-factor/:id/verify`, `DELETE /account/two-factor/:id` and `POST /account/recovery-codes` in `apps/api/src/modules/users/service.ts` and `routes.ts`, and update the factor's number in the phone change of T073
- [X] T082 [US7] Implement the removal routes over `TwoFactorRemoval` in `apps/api/src/modules/users/service.ts` and `routes.ts`: only token hashes stored; one function applies a due removal at password and Google login, when a recovery link or code is used, at the second step and when Security loads (R12)
- [X] T083 [P] [US7] Create `apps/web/src/components/auth/SecondStep.tsx`, `apps/web/src/routes/SecondStep.tsx` and `apps/web/src/lib/passkeys.ts` (`@simplewebauthn/browser`), and use them in login, recovery and `apps/web/src/components/ReauthDialog.tsx`
- [X] T084 [US7] Create `apps/web/src/components/account/TwoFactorDialogs.tsx` and `RecoveryCodesDialog.tsx`: set up and manage each method, with the line about signing out other devices for the first one (FR-088) and a way to add a phone when text needs one; "View codes" shows how many are left and creates new ones; the codes are shown only at creation. Connect them in `apps/web/src/routes/SecuritySettings.tsx`, with the advice to have two methods (FR-059) and the pending removal notice
- [X] T085 [US7] Create `apps/web/src/routes/TwoFactorRemoval.tsx` for the confirm and cancel links and add it to `apps/web/src/routes.tsx`
- [X] T086 [US7] Try a real passkey in Chromium's virtual authenticator from `apps/web/tests/visual/scenes008.ts`: set up, log out, log in. Browsers allow passkeys only on HTTPS or localhost, so this scene opens `http://localhost:5173` through a small forwarder to `web` inside the `visual` container, with `localhost` as passkey domain. This was only read in the source (plan.md, Risks)

**Checkpoint**: Two-factor works in login, Google, recovery and while editing.

---

## Phase 10: User Story 8 - Delete my account (Priority: P2)

**Goal**: Close an account and leave every coached program with the right person.

**Independent Test**: Delete a coach with two trainees, and a trainee with a coach. Check owners, who
can open each copy, and that login and registration with those emails are rejected.

**Depends on**: US5 (T063, T069).

### Tests for User Story 8

- [X] T087 [P] [US8] Write `apps/api/tests/deleteAccount.test.ts`: wrong password deletes nothing; all sessions end, also when Auth cannot be reached; login and registration refused; every row still stored (R-10); coach with two trainees (R-09); a failed transfer changes nothing; trainee with a coach (R-13); a user who is both; the coach deleting after the trainee; one valid history entry per transfer (R-08); other shares work as before and cannot be changed; handle and phone stay reserved (FR-070 to FR-072, FR-085, SC-008)
- [X] T088 [P] [US8] Extend `apps/api/tests/trainees.test.ts` and `coaching.test.ts` with deletion through its route: the former coach keeps the read only view and the deleted trainee stays in the list; a coach's save during the deletion is refused
- [X] T089 [P] [US8] Extend `apps/web/tests/traineeDeleted.test.tsx` and `apps/web/tests/security.test.tsx`: read only view with the notice, and the delete dialog

### Implementation for User Story 8

- [X] T090 [US8] `FORMER_COACH` in the shared types, program access, progress scope and coaching service: built by feature 009 and merged from `main`
- [X] T091 [US8] Implement `DELETE /account` in `apps/api/src/modules/users/service.ts` and `routes.ts`: one transaction sets `deletedAt`, calls `endCoachingForDeletedAccount` and drops a pending two-factor removal; then block in Auth, send the alert and clear cookies (R15)
- [X] T092 [US8] Check `FORMER_COACH` (built by 009) after a deletion through the route, and in `apps/web/src/routes/ProgramList.tsx`: no edit, copy or share actions, notice at the top
- [X] T093 [US8] Create `apps/web/src/components/account/DeleteAccountDialog.tsx` and the danger zone in `apps/web/src/routes/SecuritySettings.tsx` with the exact text of FR-073. FR-074 has nothing to act on until the hub exists; leave a note for it in `specs/008-supabase-auth-account-settings/quickstart.md`
- [X] T094 [US8] Add the Security loading arrangement to `apps/web/src/routes/SecuritySettings.tsx`, with the danger zone drawn at once; run `pnpm visual:008` for the four Security frames and fix every difference

**Checkpoint**: Account settings is complete.

---

## Phase 11: User Story 9 - See the shape of a screen while it loads (Priority: P3)

**Goal**: Drawn skeletons in place of every "Loading…".

**Independent Test**: Hold back the data of each listed screen and compare it with its frame at both
widths. Then let the request fail.

### Tests for User Story 9

- [X] T095 [P] [US9] Write `apps/web/tests/loading.test.tsx`: each screen and dialog shows its skeleton and its fixed parts, the error replaces it, a refresh keeps the data, and login, signup and reset never show the app layout; a search of `apps/web/src` finds no "Loading…" text (FR-001 to FR-006, SC-010). Update tests that look for the old text

### Implementation for User Story 9

- [X] T096 [P] [US9] Session check in `apps/web/src/routes/RequireAuth.tsx`, inside `AppShell` or `AccountShell` by path, with the session bar as blocks in `apps/web/src/components/shell/SessionBar.tsx`; an empty background in `apps/web/src/routes/PublicOnly.tsx`
- [X] T097 [P] [US9] Program list in `apps/web/src/routes/ProgramList.tsx`
- [X] T098 [P] [US9] Program in `apps/web/src/routes/ProgramDetail.tsx`
- [X] T099 [P] [US9] Trainee list in `apps/web/src/routes/TraineeList.tsx`
- [X] T100 [P] [US9] Dialogs in `apps/web/src/components/ExercisePicker.tsx` and `apps/web/src/components/ExerciseDetailDialog.tsx`
- [X] T101 [US9] Run `pnpm visual:008` for the loading frames and `pnpm visual:007` for the dashboard skeleton; fix every difference in `apps/web/src/routes/` and `apps/web/src/components/`

**Checkpoint**: All stories work.

---

## Phase 12: Polish & Cross-Cutting Concerns

- [X] T102 [P] Update `README.md`: login, inbox, tests with the `test` service, one-way move with backup, Google and Twilio variables, `APP_URL`, `APP_HOST` and `PROXY_HOPS` (FR-089), and the settings a hosted Supabase project needs (FR-025)
- [X] T103 [P] Check every new dialog and screen by keyboard, at 390 px and with 44 px touch areas; extend `apps/web/tests/touchTargets.test.tsx` and `apps/web/tests/mobile.test.tsx`
- [X] T104 Search the code for leftovers and for work out of scope (FR-027, FR-078): `req.session`, `handleFromEmail`, Billing, workspaces, Hub link, any use of the `auth` schema outside tests, and any token, code or password in logs under `apps/api/src/`
- [X] T105 Run `/security-review` on the branch and fix what it finds in `apps/api/src/`. After T110
- [X] T106 Run all of quickstart.md on a clean Compose project, timing SC-004 and SC-005, checking SC-003 and that every task possible before still is (SC-012), measure what the session check adds to a request (R3), and correct `specs/008-supabase-auth-account-settings/quickstart.md` where it differs. After T110; the pass from another device is T111
- [X] T107 Run `pnpm visual:008` until the exit code is 0 and `pnpm visual:007`, whose only new differences may come from this feature's handles, pictures and account link; write the report to `specs/008-supabase-auth-account-settings/frames/`
- [ ] T108 Design owner reviews `specs/008-supabase-auth-account-settings/frames/` side by side, undrawn surfaces included, and accepts each screen and the success text (FR-075, FR-077, SC-011). Only the user can close this task. On 2026-12-24 the owner approved the undrawn screens captured in `frames/undrawn/` and accepted difference 13 (badge offset); on 2026-12-26 the owner accepted the delete account dialog, the drawn frames that have screenshots, the six two-factor screens added on 2026-12-25 and the success text. On 2026-12-26, once US9 was built, the owner accepted its loading screens. On 2026-12-27 the owner accepted the change password, email and phone, link and unlink Google, set password and security key dialogs, set password and unlink Google in the running app. Open: the set up of text messages, postponed with phone authentication (see Postponed)
- [X] T109 Log a failed Google sign-in on one line in `apps/api/src/modules/users/routes.ts` (SonarCloud log injection finding on PR 8)
- [X] T110 Make the public address configurable (FR-089, R19): in `docker/docker-compose.yml`, `APP_URL` and `APP_HOST` replace every fixed localhost address of `auth`, `api` and `web`, with localhost as default; `apps/web/vite.config.ts` accepts `APP_HOST`; `apps/api/src/app.ts` trusts `PROXY_HOPS` proxies, 1 by default (FR-086); `apps/api/src/server.ts` refuses to start with an `APP_URL` that R19 does not allow; `apps/api/src/lib/supabase/cookies.ts` makes cookies Secure when `APP_URL` is HTTPS; `auth-test`, `test` and the services of `docker/docker-compose.visual.yml` stay on localhost. Tests first, in `apps/api/tests/`: accepted and refused addresses, Secure cookies, and with 2 hops one device's wrong passwords do not delay another. Check that `docker compose config` without the variables gives the same values as before, and that the suites pass with them set
- [X] T111 Do the pass from another device in quickstart.md section 5: Google sign-in, an email link and a new passkey through the HTTPS address, and wrong passwords on one device that do not delay another (FR-086, FR-089). Depends on T110; it needs the owner's tailnet and Google client
- [ ] T112 Capture the undrawn dialogs missing from `frames/undrawn/` at 1440 and 390 px (FR-077). Done on 2026-12-27: change password, email and phone, link Google, and set up of a security key (as a browser without passkeys shows it). Left: set password, unlink Google and set up of text messages. Set password needs a seeded user with no password and unlink Google one with Google linked, in `apps/web/tests/visual/seed008.ts`; the seeded coach can already open the text set up. Then the design owner reviews the text set up (T108). The text set up is postponed (see Postponed); the other two are not

### Postponed: phone authentication

Decided by the project owner on 2026-12-27. The code for text messages (recovery, phone number and
second step) stays in place, off by default (`SMS_ENABLED=false`). Before it is turned on:

- Test it with a real provider; only the test hook has been used.
- Capture and review the set up of text messages (T108, T112).
- Look again at the phone number that an unconfirmed request can hold (research R1).

---

## Dependencies & Execution Order

```text
Setup (1) → Foundational (2) ─┬→ US1 → US2 → US3 ───────────────┐
                              ├→ US4 → US5 ─┬→ US6 → US7 ←──────┘
                              │             └→ US8
                              └→ US9 (app screens; T096 needs US4)
All stories → Polish (12)
```

- **US1 and US2** ship together: with only US1, new people cannot register.
- **US3** needs US2 for the card, password fields and mailer use. Its text part is tested with a phone
  set directly in Auth and `User`, so it does not wait for US6.
- **US4** needs only Phase 2.
- **US5** needs the shell from US4 and the password fields from US2 (T037).
- **US6 and US8** need US5's Security screen and identity confirmation.
- **US7** needs US5 and US6, and extends US3.
- **US9** needs T022. T096 also needs `AccountShell` (T057).
- In each story: tests, then schemas, API, web, visual check.

## Parallel Opportunities

- **Setup**: T002 to T005 together, while T007 to T010 are done in order.
- **Foundational**: T011, T013 to T017, T022 and T023 together. T019 to T021 are in order.
- **Between stories**: US4 beside US1 to US3; US8 beside US6 and US7; US9 at any time after T022.
  Stories that change `users/service.ts` at the same time need care when merging.

```text
US1: T024, T025
US2: T031, T032, T033, T034, then T035, T037, T038
US3: T043, T044, then T047 beside T045 and T046
US4: T050, T051, T052
US5: T060, T061, T062, then T067 beside T065 and T066
US6: T071, T072
US7: T075, T076, T077, T078, then T083 beside T079 to T082
US8: T087, T088, T089
US9: T097, T098, T099, T100
```

## Implementation Strategy

### MVP first

1. Phases 1 and 2.
2. US1 and US2. **Stop and validate** with quickstart.md sections 1 to 3.
3. This is the smallest version that can replace today's app without losing a function.

### Incremental delivery

1. US3 completes the P1 stories.
2. US4 next, because the hub feature waits for profile data.
3. US5, US6, US7 and US8, each usable on its own.
4. US9 whenever it is convenient, then Polish.

### Notes

- Commit only when the user asks.
- If a behaviour of Supabase Auth turns out different from research.md, stop and update the spec or
  research before building that part.
- Never run the move against the user's own development data without a backup and their agreement.
