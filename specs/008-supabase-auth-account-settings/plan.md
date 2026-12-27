# Implementation Plan: Supabase Authentication, Account Settings and Loading Skeletons

**Branch**: `feat/account-settings|supabase-auth` | **Date**: 2026-12-24 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/008-supabase-auth-account-settings/spec.md`

## Summary

Replace the app's own login with Supabase Auth, move every existing user with the same id and
password, add account settings (Profile and Security), password recovery, two-factor and account
deletion, and replace every "Loading…" with the drawn skeletons.

The browser keeps talking only to our API. The API is the single client of a Supabase Auth server
that runs in Docker Compose on the existing database, keeps its tokens in httpOnly cookies, and checks
each session with it on every request. Profiles, permissions and files stay where they are. The main
behaviours were tested against Supabase Auth v2.200.0 ([research.md](research.md), R1).

## Technical Context

**Language/Version**: TypeScript 5.9, strict

**Primary Dependencies**: existing: Express 5, Prisma 6, Zod 4, `@node-rs/argon2` (old hashes only),
React 19, React Router 7, TanStack Query 5, Tailwind CSS 4, shadcn/ui, react-hook-form.
New in the API: `nodemailer`, `image-size`, `libphonenumber-js`, `jose` (Google token check).
New in the web: `@simplewebauthn/browser`. Removed: `express-session`, `connect-pg-simple`.

**Services**: new in Compose: `supabase/gotrue:v2.200.0`, `axllent/mailpit:v1.35.1`, both pinned, and
a one-shot `auth-setup`

**Storage**: PostgreSQL 17, migration `0007_auth_profiles`; schema `auth` owned by Supabase Auth;
pictures in `/uploads/profiles`

**Testing**: Vitest + supertest against a real Auth server, Vitest + Testing Library (web), Playwright
visual check (`pnpm visual:008`), all in Compose

**Target Platform**: Web, desktop and mobile browsers; 390–1920 px

**Project Type**: Web application, pnpm monorepo (`apps/api`, `apps/web`, `packages/shared`)

**Performance Goals**: recovery and authenticator setup each under 3 minutes for a person (SC-004,
SC-005). The session check adds one call inside the Compose network to each request; it is measured
before any cache is considered

**Constraints**: R-01; works with no external account; our code never touches the `auth` schema; no
draft lost at login (SC-009); migration `0008` belongs to the hub

**Scale/Scope**: 12 new web routes, 36 API routes, 24 frames, 1 migration, 1 user move

No open unknowns: all resolved in [research.md](research.md).

## Constitution Check

*Checked before Phase 0 and again after Phase 1, against v1.5.0, merged with `main` as v3.1.0.*

| Gate | Result |
|---|---|
| I / R-01 Single Compose | Pass. Auth, inbox, move and tests run in Compose. Google and texts are optional |
| R-02 to R-07 Copies, permissions, levels | Pass. Share levels stay at three; `FORMER_COACH` (from 009) is a derived read only role, not a share |
| R-08 History | Pass. Ownership transfers at deletion append entries through `endCoaching` |
| R-09 Coach deleted | Pass. Same database transaction as the deletion |
| R-10 Logical deletion | Pass. Accounts get `deletedAt` and are blocked in Auth. Only unconfirmed registrations, which are not accounts, are removed |
| R-13 Deleted trainee | Pass. Feature 009's ended share keeps the coach's view and the notice |
| R-14 Unique emails | Pass. Checked in our API for signup, Google and email change, plus both unique constraints |
| R-11, R-12, R-15 to R-18 | Not touched |
| V / R-19 Background jobs | Not applicable, no job is added. See Complexity Tracking |
| VI Design file | Pass. Built to the frames; differences are listed in [contracts/ui.md](contracts/ui.md) |
| Authentication (stack) | Pass. Supabase only authenticates; email and password need no configuration |
| File storage | Pass. `/uploads` only |
| Module structure | Pass. Everything is in `users`, with its three files; helpers go in `lib` |
| Validation | Pass. Zod schemas in `packages/shared`, used by API and forms |
| Error codes | One addition, 429. See Complexity Tracking |
| Zero Shadow Code | Pass. No Billing, workspaces, Hub link or public profile page |

Post-design re-check: no unjustified violation. The two conflicts between the spec and Supabase were
decided by the user and recorded in the spec before planning continued.

## Complexity Tracking

| Departure | Why needed | Simpler alternative rejected because |
|---|---|---|
| Two-factor removal is applied at the next login or visit to Security, not by a worker job (R12) | The worker app does not exist, and two-factor only acts at those moments | A worker for one timer adds a service with no change in protection. The removal email can arrive after day 7 |
| The API runs Google's redirect itself and hands the token to Supabase (R7) | Supabase joins accounts with the same email automatically, which FR-049 forbids | Its own redirect needs an option that blocks setting a password later (FR-046) |
| Status 429, not in the constitution's list | FR-069 needs "wait and try again" to be told apart from wrong input | 400 or 403 would show the wrong message |
| `googleSub`, `hasPassword`, `email` and `phone` are kept in our `User` as well | R-14, FR-048, FR-049 and recovery by phone are decided before calling Auth, which cannot search by phone | Reading `auth` tables would tie the app to one Supabase version and rule out a hosted project |

## Project Structure

### Documentation (this feature)

```text
specs/008-supabase-auth-account-settings/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── api.md
│   └── ui.md
├── checklists/requirements.md
└── tasks.md             # created by /speckit-tasks
```

### Source Code (repository root)

```text
docker/
├── docker-compose.yml            # auth-setup, auth, mail; profile "test": auth-test, test
├── docker-compose.visual.yml     # suite 008
└── auth-setup.sql                # schema and role that Auth needs
prisma/
├── schema.prisma, migrations/0007_auth_profiles/
└── moveUsersToSupabase.ts
packages/shared/src/schemas/
├── auth.ts                       # password rules, registration, login, recovery, second step
├── account.ts                    # profile, security, contact details
└── progress.ts                   # handleFromEmail leaves; handle becomes data
apps/api/src/
├── lib/supabase/                 # client.ts (HTTP calls), cookies.ts, google.ts
├── lib/mail/                     # mailer.ts, messages.ts
├── lib/security/                 # breach.ts, limits.ts, confirm.ts
├── lib/uploads/images.ts         # profile pictures
├── lib/access/                   # FORMER_COACH, trainee scope
├── middleware/                   # requireAuth, requireJson; session.ts removed
└── modules/users/, modules/coaching/, modules/programs/
apps/web/src/
├── api/auth.ts, api/account.ts
├── components/ui/skeleton.tsx
├── components/account/           # AccountShell, profile and security parts, dialogs
├── components/auth/              # AuthCard, CodeInput, PasswordFields, SecondStep, GoogleButton
├── components/ReauthDialog.tsx
└── routes/                       # screens in contracts/ui.md
apps/web/tests/visual/            # targets.008.json, seed008.ts, scenes008.ts, accepted.008.json
```

**Structure Decision**: existing apps and modules. `users/service.ts` holds the account rules and
calls the helpers in `lib`, so it keeps the three-file rule without mixing in HTTP or email code.

## Delivery Order

1. **Visual check first** (FR-076): targets, seed, scenes. Runs and fails on today's app.
2. **Compose and test setup**: Auth, inbox, `test` profile, and new test helpers. The current
   `loggedIn()` helper registers with an 11-character password and no confirmation, so every API test
   depends on this step.
3. **Foundation**: migration `0007`, session check, shared skeleton block, and password login.
4. **Move of existing users** (US1), then **registration and sessions** (US2).
5. **Recovery** (US3), **profile** (US4), **sign-in methods and Google** (US5), **contact details**
   (US6).
6. **Two-factor** (US7), including recovery codes and removal by email.
7. **Account deletion** (US8), with the coaching rules.
8. **Skeletons** (US9). Independent of US1 to US8 except for the two account screens, so it can start
   right after step 3.
9. **Visual pass** and design owner review.

Steps 2 to 4 must reach `main` together: between them nobody could log in or register.

## Risks

- **The move is one way.** Going back to the previous version needs the database backup in
  [quickstart.md](quickstart.md). Old hashes stay until every user is moved.
- **Not tested yet**: sending real texts and a hosted Supabase project. With Google, linking and logging
  in were tried with real credentials on 2026-12-24; the rest of that pass is T070. Passkeys were tried
  only in Chromium's virtual authenticator (T086).
- **Public address** (FR-089, [research R19](research.md#r19-public-address)): it is one configured
  address, localhost by default. Changing it makes existing passkeys stop working, and a proxy in front
  must be counted in `PROXY_HOPS` or the password delay is shared between devices.
- **Phone numbers can be held**: an unconfirmed request can keep the number's real owner from adding
  it (research R1). Check again when Supabase Auth is upgraded, and before texts are enabled publicly.
- **One more dependency per request**: if Auth is down, nobody can use the app. The API answers with
  the friendly error, never by skipping the check.
- **Hub branch**: both features change `User` and the shell. The hub's first part (`0008`) merged first;
  this branch merged it, and the hub's second part follows this feature.
- **Success frame** shows a number of devices that Supabase does not report. The design owner must
  accept the text without it.
