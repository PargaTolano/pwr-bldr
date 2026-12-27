---

description: "Task list for feature 009: hub, program visibility and public profiles"
---

# Tasks: Hub, Program Visibility and Public Profiles

**Input**: Design documents from `/specs/009-hub-public-profiles/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, contracts/ui.md,
quickstart.md

**Tests**: Included. FR-070 requires the visual check to be written first and to fail first, and
quickstart.md names the test files. Within each story, tests come before implementation and must fail
before it.

**Organization**: Grouped by user story. Stories 1 to 6 (Part A) can be built now. Stories 7 to 9
(Part B) start after the merge point in Phase 9.

**Commits**: One commit per completed phase, on the current branch. No new branches.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story from spec.md (US1–US9)

## Path Conventions

pnpm monorepo: `apps/api/src`, `apps/api/tests`, `apps/web/src`, `apps/web/tests`,
`packages/shared/src`, `prisma/`, `docker/`. Paths are from the repository root.

---

# Part A: before the account feature

## Phase 1: Setup (visual check first)

**Purpose**: The 009 visual check, written before the screens so that it fails on today's app.

- [X] T001 Dump these nodes of `pwr-bldr-ux.figcraft` with figcraft `get_node` at depth 14 into the scratchpad: 17349, 18135, 18427, 18614, 17499, 18801 (Hub); 16391, 19103, 406, 1031, 2757, 3739, 4393, 4924, 16764, 16801, 7506, 7465 (Programs). Create `apps/web/tests/visual/extract-targets009.ts`, modelled on `extract-targets007.ts`, and run it to write `apps/web/tests/visual/targets.009.json`. Frame 16391 becomes one target per drawn header (contracts/ui.md). Do not change the 006 and 007 targets
- [X] T002 [P] Create `apps/web/tests/visual/accepted.009.json` with the differences in contracts/ui.md "Visual check": those accepted by the spec as "accepted", the others as "proposed"
- [X] T003 [P] Create `apps/web/tests/visual/seed009.ts`: through the API, the users and programs drawn in the Hub frames (names, descriptions, tags, weeks, days) and the program UL UFB in each state of frame 16391. Then with SQL over `DATABASE_URL`, the drawn copies, ratings and total (214 public programs; 4.6 from 38 ratings; 1,284 copies). List each drawn number it cannot reach in `accepted.009.json`. It uses fields that do not exist yet, so its first run fails
- [X] T004 [P] Create `apps/web/tests/visual/scenes009.ts` with the steps that reach each frame of stories 1 to 6 in contracts/ui.md at its width, and the "By eye" surfaces of those stories at 1440 and 390 px
- [X] T005 Add `--feature 009` to `apps/web/tests/visual/run.ts` (targets, accepted, seed, scenes; clock fixed to 2026-12-20T12:00:00 UTC) and the script `visual:009` to `package.json`, copied from `visual:007` with project `pwr-bldr-visual-009` and `FEATURE=009 FRAMES_SPEC=009-hub-public-profiles`. The 006 and 007 paths stay unchanged
- [X] T006 Run `pnpm visual:009`, confirm that every frame fails, and keep the report as `specs/009-hub-public-profiles/first-failure-report.md`
- [X] T007 [P] Document the 009 suite in `apps/web/tests/visual/README.md`: nodes, regenerating targets, command, SQL seeding

**Checkpoint**: The 009 visual check runs in Compose and fails on every frame.

---

## Phase 2: Foundational (blocking prerequisites)

**Purpose**: Stored data, shared schemas, roles and the plan view.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

### Tests (write first, must fail)

- [X] T008 [P] Write `apps/api/tests/planView.test.ts` for `toPlan` (research R2). A program with completed and attempted sets, done values, notes, failure reasons, 1RMs with sources, and weight, percentage and RPE cells both typed and computed. Expect sets Pending and empty, computed cells null, typed cells and block notes kept, lifts listed with null values, `updatedAt` equal to `createdAt` and `version` equal to `editVersion`. Walk the whole result and assert that no hidden value appears anywhere
- [X] T009 [P] Write `apps/api/tests/planHash.test.ts` (research R5): equal for a copy with new ids, and for programs that differ only in results, 1RMs, tags, description or visibility; different for another name, unit system, day labels, structure, typed value, block note or owner
- [X] T010 [P] Write `apps/api/tests/migration0008.test.ts`, following `migration.test.ts`: existing programs are private; `copiedByOther` is true for a copy made by another user, false for own and coached copies, also after coaching ended; ended trainee links become `COACH_ENDED` and dismissed; `prisma/convertHistory.ts` adds no history entry afterwards (research R4, R7, R8)
- [X] T011 [P] Extend `packages/shared/tests/structure.test.ts`: a null 1RM is valid; a percentage without weight is accepted only for an exercise listed with a null 1RM in a block with a weight column, and still rejected otherwise (FR-030); tag and description limits; tag keys ignore case, outer spaces and repeated inner spaces

### Implementation

- [X] T012 Update `prisma/schema.prisma` and create `prisma/migrations/0008_hub_profiles/migration.sql` as in data-model.md: the enums; `Program.visibility` default `PRIVATE`, `description` default `""`, `copiedByOther` default false, `planHash` char(64) null; `ProgramOneRepMax.value` nullable; `ProgramShare.endReason` and `noticeDismissedAt`; tables `ProgramTag`, `ProgramRating`, `CoachReview`, `CoachingRequest`; the checks (public requires `planHash`; stars 1 to 5; review text at most 500; two different users); the partial unique indexes on `(ownerId, planHash)` where public and not deleted, and on `(coachId, requesterId)` where pending; and the backfill. Nothing may refer to migration `0007`
- [X] T013 Update `packages/shared/src/schemas/program.ts`, `packages/shared/src/schemas/content.ts` and `packages/shared/src/schemas/share.ts`: visibility; optional `description` (trimmed, at most 160 characters); optional `tags` (at most 5, 1 to 24 characters, no comma, unique by key) with the shared `tagKey` function; nullable 1RM `value`; roles `VISITOR` and `FORMER_COACH`; the new response fields in contracts/api.md; and the `weightIssues` exception
- [X] T014 Make every use of a 1RM value accept null: `apps/api/src/lib/calc/applyCalculations.ts`, `apps/api/src/modules/programs/service.ts`, `apps/web/src/api/useCalcPreview.ts`, `apps/web/src/api/useRoundedRpe.ts`, `apps/web/src/lib/draftReducer.ts` and `apps/web/src/components/OneRepMaxPanel.tsx` (shows "not set"). Let the compiler find the rest
- [X] T015 [P] Create `apps/api/src/lib/access/planView.ts` with `toPlan` (research R2)
- [X] T016 Create `apps/api/src/lib/hash/planHash.ts` on top of `toPlan` and `canonicalJson`, with cells keyed by column position (research R5)
- [X] T017 Add the optional `code` to `HttpError`, `conflict` and the error body in `apps/api/src/middleware/errorHandler.ts`, and to `ApiError` in `apps/web/src/api/client.ts`. Send `PROGRAM_CHANGED` from the existing version conflict, and make `apps/web/src/routes/ProgramDetail.tsx` open "Program changed elsewhere" only for it (research R6)
- [X] T018 In `apps/api/src/lib/access/programAccess.ts`, resolve `VISITOR` for public programs and `FORMER_COACH` for the `sharedById` of a `TRAINEE_DELETED` link whose trainee is deleted, after owner and active share. Add `canCopy`. Add neither role to the edit, feedback or owner lists (research R1, R8)
- [X] T019 Load visibility, description and tags in `loadContent`, write them in `writeTree` and the program update, and add them to `toSnapshot` only when not default, in `apps/api/src/modules/programs/service.ts` (research R7). Add the new tables to `reset()` in `apps/api/tests/helpers.ts`

**Checkpoint**: The app behaves as before, with every program private. All existing tests pass.

---

## Phase 3: User Story 1 - Publish a program and let others view it (Priority: P1) 🎯 MVP

**Goal**: Owners publish and unpublish. Visitors see the plan and nothing else.

**Independent Test**: Publish a program with results and 1RMs, open it as a stranger, inspect the
response, then make it private.

### Tests for User Story 1 (write first, must fail)

- [X] T020 [P] [US1] Write `apps/api/tests/visibility.test.ts`: new programs private; owner publishes; a visitor's `GET` holds none of the hidden data; edit, feedback, share, history, delete and progress routes refuse a visitor; 403 when a full permissions user sends `visibility`; stranger gets the same 404 for private and unknown; 409 `ALREADY_PUBLISHED` when publishing or editing into an identical public program, also for two simultaneous saves; allowed when the other is private or deleted; 409 `COACHING_ACTIVE` for a coached copy; publish and unpublish add history entries
- [X] T021 [P] [US1] Extend `apps/api/tests/exercises.test.ts` and `uploads.test.ts`: a visitor can open the details and images of a custom exercise in a public program, not after it is private, and never finds it in search (FR-012)
- [X] T022 [P] [US1] Write `apps/web/tests/visibility.test.tsx`: the select only for the owner while editing; the tag for everyone otherwise; the Public option disabled on a coached copy; saving public → private opens the dialog with the number of copies, and Cancel keeps the draft; `ALREADY_PUBLISHED` keeps the draft and shows the message

### Implementation for User Story 1

- [X] T023 [US1] Accept `visibility` in `saveContent` (`apps/api/src/modules/programs/service.ts`): owner only, coaching check, `planHash` set while public and null while private, and the `Program_published_plan_key` violation mapped to `ALREADY_PUBLISHED` instead of "duplicate identifiers"
- [X] T024 [US1] Return the plan view, visibility and `access.canCopy` from `getProgram`, and `visibility` from `listPrograms`, in `apps/api/src/modules/programs/service.ts`
- [X] T025 [US1] Let `openableBy` in `apps/api/src/modules/programs/service.ts` include public programs, for exercise details and images only
- [X] T026 [P] [US1] Create `apps/web/src/components/program/VisibilitySelect.tsx` and `VisibilityTag.tsx` from design nodes 16200, 16215, 16246 and 9031
- [X] T027 [P] [US1] Give `apps/web/src/components/ConfirmDialog.tsx` a primary variant with an icon, matching node 16764. Existing uses stay unchanged
- [X] T028 [US1] Add visibility to `apps/web/src/lib/draftReducer.ts`, `ProgramHeader.tsx` and `routes/ProgramDetail.tsx`: the select, the tag, the "Make private" confirmation on save, the messages for the new codes, and a read only page for visitors

**Checkpoint**: Programs can be published and viewed by address, with no training data leaked.

---

## Phase 4: User Story 2 - Copy programs under the new rules (Priority: P1)

**Goal**: Public programs can be copied by anyone, private ones only by their owner.

**Independent Test**: Try the copy as every role on one private and one public program.

### Tests for User Story 2 (write first, must fail)

- [X] T029 [P] [US2] Update `apps/api/tests/copy.test.ts`: the role table in data-model.md for private and public; a copy by another user has null 1RMs, null computed values, Pending sets, same tags and description, private, `copiedByOther`; the owner's copy keeps 1RMs and does not count; coached copies unchanged and not counted. Change the existing cases where a share allowed copying a private program (R-06)
- [X] T030 [P] [US2] Extend `apps/api/tests/save.test.ts`: a copy with null 1RMs can be renamed and saved; entering a 1RM calculates its weights; its owner can copy it and share it as trainee; removing the lift brings the weight rule back (FR-028, FR-030)
- [X] T031 [P] [US2] Write `apps/web/tests/copying.test.tsx`: copy button and notices "Copying is off" and "Copying is off while you are coached" for each role

### Implementation for User Story 2

- [X] T032 [US2] Give `copyProgram` in `apps/api/src/modules/programs/service.ts` the modes `own`, `other` and `coaching` (research R4) and check `canCopy` in `copyToMyPrograms`, with 403 "Copying is off for this program." Pass `coaching` from `apps/api/src/modules/shares/service.ts`
- [X] T033 [P] [US2] Create `apps/web/src/components/ui/notice.tsx` (node 16177) and `apps/web/src/components/program/CopyNotice.tsx`
- [X] T034 [US2] Show the copy button or the notice from `access.canCopy` in `apps/web/src/components/ProgramHeader.tsx` and `routes/ProgramDetail.tsx`, and change the "View and copy only" hint in `apps/web/src/components/ShareDialog.tsx` (contracts/ui.md)

**Checkpoint**: Stories 1 and 2 can ship together.

---

## Phase 5: User Story 3 - Find programs on the Hub (Priority: P1)

**Goal**: Browse, search and sort all public programs.

**Independent Test**: With seeded programs, check cards, total, orders, search, "Load more" and the
empty result.

### Tests for User Story 3 (write first, must fail)

- [X] T035 [P] [US3] Write `apps/api/tests/hub.test.ts`: only public, not deleted programs, the viewer's own included; card values, with the highest training days per week and 0 without weeks; the three orders with unrated last and ties by copies then name (ratings and copies inserted directly); search ignoring case and with `%` and `_` as plain text; `total` and `matching`; groups of 8; deleted authors marked; no email, 1RM or date in the response; under 1 s with 1,000 programs (SC-004)
- [X] T036 [P] [US3] Write `apps/web/tests/hub.test.tsx`: link position and highlight; cards and singular counts; debounced search; order; "Load more" without repeats when results shift; empty state and "Clear filters"; state kept when going back; author shown as text

### Implementation for User Story 3

- [X] T037 [US3] Create `packages/shared/src/schemas/hub.ts` with the query, card and list types of contracts/api.md, and export it from `packages/shared/src/index.ts`
- [X] T038 [US3] Create `apps/api/src/modules/hub/{routes,service,schema}.ts` with `GET /hub/programs` (research R9) and mount it in `apps/api/src/app.ts` after `requireAuth`. Read the handle through a `publicHandle(user)` helper in `apps/api/src/modules/users/service.ts` (research R12)
- [X] T039 [P] [US3] Create `apps/web/src/api/hub.ts` with an infinite query keyed by the address state (research R10)
- [X] T040 [P] [US3] Create `apps/web/src/components/hub/ProgramCard.tsx` (node 9043, author optional) and `SortControl.tsx` (node 17208), with the Globe, Star, Fork and Tag icons in `apps/web/src/components/Icon.tsx`
- [X] T041 [US3] Create `apps/web/src/routes/Hub.tsx`, add `/hub` to `apps/web/src/routes.tsx`, and add the Hub link to `apps/web/src/components/shell/Sidenav.tsx` and the section name to the mobile top bar

**Checkpoint**: Published programs can be found, opened and copied.

---

## Phase 6: User Story 4 - Describe and tag programs, and filter by tag (Priority: P2)

**Goal**: Tags and a description on programs, and the tag filter on the Hub.

**Independent Test**: Tag a program in every way, reach the limit, publish it, filter the Hub by two
tags.

### Tests for User Story 4 (write first, must fail)

- [X] T042 [P] [US4] Write `apps/api/tests/tags.test.ts`: saved by owner and full permissions users, refused for others; 6 tags, 25 characters, repeated by case and 161 characters of description are 400; missing fields mean unchanged; both enter history; `GET /hub/tags` never returns a tag used only by private or deleted programs, prefers the most used spelling and names that start with the text, at most 8; `tag` filters combine with search and order and require all tags
- [X] T043 [P] [US4] Write `apps/web/tests/tagInput.test.tsx`: Enter, comma, suggestion, Backspace, Escape, arrows; no repeats; the limit text; "Create" in edit mode only; the Hub filter accepts only suggestions

### Implementation for User Story 4

- [X] T044 [US4] Add `GET /hub/tags` and the `tag` filter to `apps/api/src/modules/hub/{routes,service}.ts` (research R9, R11)
- [X] T045 [P] [US4] Create `apps/web/src/components/ui/tag-input.tsx` as a combobox from nodes 17126, 17165 and 16845, with `allowCreate`
- [X] T046 [P] [US4] Create `apps/web/src/components/program/DescriptionField.tsx` with a counter to 160
- [X] T047 [US4] Add tags and description to `apps/web/src/lib/draftReducer.ts`, `apps/web/src/components/ProgramHeader.tsx` and `apps/web/src/routes/ProgramDetail.tsx`, editing and viewing
- [X] T048 [US4] Create `apps/web/src/components/hub/HubFilters.tsx` and use it in `apps/web/src/routes/Hub.tsx`

**Checkpoint**: The Hub matches its six frames.

---

## Phase 7: User Story 5 - Rate public programs (Priority: P2)

**Goal**: One changeable rating per user, with averages and copies on the program.

**Independent Test**: Two users rate, change and remove ratings, and the numbers follow.

### Tests for User Story 5 (write first, must fail)

- [X] T049 [P] [US5] Write `apps/api/tests/ratings.test.ts`: rate, change, remove; one per user, also with simultaneous requests; 403 for the owner and on private programs; 400 outside 1 to 5; average with one decimal; `stats` null for shared users while private and present for the owner; ratings back after publishing again; the copy count of FR-016
- [X] T050 [P] [US5] Write `apps/web/tests/ratings.test.tsx`: "No ratings yet", singular and plural, "Rate" and "Your rating: 4", choosing by keyboard, "Remove rating"

### Implementation for User Story 5

- [X] T051 [US5] Add `PUT` and `DELETE /programs/:id/rating` to `apps/api/src/modules/hub/{routes,service}.ts` and export a `programStats` function there. Use it in `getProgram` and `saveContent`
- [X] T052 [P] [US5] Create `apps/web/src/components/ui/rating-input.tsx` (node 16224, radio group), `components/program/ProgramStats.tsx` (16189) and `components/program/RateMenu.tsx` (16267)
- [X] T053 [US5] Add both to `apps/web/src/components/ProgramHeader.tsx`, with the mutations in `apps/web/src/api/hub.ts` updating the program and Hub queries

**Checkpoint**: Ratings drive the Stars order.

---

## Phase 8: User Story 6 - End coaching from either side (Priority: P2)

**Goal**: Coach or trainee ends coaching. The trainee owns the copy and is told so.

**Independent Test**: End coaching once from each side and check ownership, access and the notice.

### Tests for User Story 6 (write first, must fail)

- [X] T054 [P] [US6] Extend `apps/api/tests/coaching.test.ts`: ending as coach and as trainee; 409 `COACHING_ENDED` the second time and for two simultaneous requests; refused for other roles; notice until dismissed, per account; `endCoachingForDeletedAccount` for a coach (all trainees become owners, coach loses access) and for a trainee (copy becomes theirs, coach reads it, cannot edit, log, share or copy it); everything rolled back when one step fails
- [X] T055 [P] [US6] Extend `apps/api/tests/trainees.test.ts`, `list.test.ts` and `progressAccess.test.ts`: copies of deleted trainees stay in the former coach's program list (`readOnly`), trainee list and coach view; they no longer count as active
- [X] T056 [P] [US6] Write `apps/web/tests/endCoaching.test.tsx`: the trainee's button and dialog, the coach's drawn wording (node 16801), the dismissible notice, the read only page with the deleted-trainee notice

### Implementation for User Story 6

- [X] T057 [US6] Give `endCoaching` a reason, lock the link, and add `endCoachingForDeletedAccount` in `apps/api/src/modules/coaching/service.ts`. Pass `COACH_ENDED` from `apps/api/src/modules/shares/service.ts` (research R8)
- [X] T058 [US6] Add `POST /programs/:id/coaching/end` and `/dismiss-notice` to `apps/api/src/modules/coaching/routes.ts`, and `access.coachingEnded` to `getProgram`
- [X] T059 [US6] Include `TRAINEE_DELETED` links in `coachScopeProgramIds`, `isCoach` and `findTrainee` (`apps/api/src/lib/access/progressScope.ts`), `listTrainees` and `listPrograms`
- [X] T060 [US6] Create `apps/web/src/components/program/CoachingEndedNotice.tsx`, add "End coaching" for the trainee to `ProgramHeader.tsx`, and update the coach's dialog text in `ShareDialog.tsx`
- [X] T061 [US6] Run `pnpm visual:009` and fix every difference of stories 1 to 6 in `apps/web/src`, or record it in `apps/web/tests/visual/accepted.009.json` as proposed
- [X] T061a [US6] Sharing a coached copy again with its trainee at trainee level keeps the earlier coaching link (FR-037a): test in `apps/api/tests/coaching.test.ts`, fix in `apps/api/src/modules/shares/service.ts`
- [X] T061b [US6] Refuse a full or view and copy share of a coached copy to its trainee (FR-037b): test in `apps/api/tests/coaching.test.ts`, fix in `apps/api/src/modules/shares/service.ts`

**Checkpoint**: Part A is complete and can be reviewed on its own.

---

# Part B: after the account feature

## Phase 9: Merge point (blocks stories 7 to 9)

**⚠️ STOP**: Start only when the account feature (`specs/008-*`, migration `0007`) is in `main`. The
user decides when to merge.

**Order (2026-12-24)**: Part A merges into `main` first. The account feature then merges `main`,
records no former coach of its own (no `Program.readOnlyCoachId`), builds account deletion on
`endCoachingForDeletedAccount`, and resolves the conflicts listed in T062 on its side. It runs the
T063 check before it merges. T062 to T064 then verify the result here.

- [X] T062 Merge `main` into the current branch. Resolve `prisma/schema.prisma`, `apps/web/src/components/shell/Sidenav.tsx`, `apps/web/src/routes/RequireAuth.tsx`, `apps/web/src/routes.tsx`, `apps/api/src/modules/coaching/service.ts` and `.specify/memory/constitution.md` (one version line covering both amendments)
- [X] T063 Check that `prisma migrate deploy` applies `0007` on a database that already has `0008`, and both on an empty one, and that both end with the same schema. Add the case to `apps/api/tests/migration0008.test.ts`
- [X] T064 Make account deletion call `endCoachingForDeletedAccount` in its transaction, in `apps/api/src/modules/users/service.ts`, removing any duplicate logic. Extend `apps/api/tests/coaching.test.ts` with deletion through its route
- [X] T065 Make `publicHandle` in `apps/api/src/modules/users/service.ts` return the stored handle, and update the handles in `apps/api/tests/hub.test.ts`
- [X] T066 Replace the Hub's "Loading…" in `apps/web/src/routes/Hub.tsx` with one shared loading block per card, announced as busy and still with reduced motion (FR-068), tested in `apps/web/tests/hub.test.tsx`

**Checkpoint**: All tests of both features pass together.

---

## Phase 10: User Story 7 - View a public profile (Priority: P3)

**Goal**: `/@handle` shows who someone is and their featured programs.

**Independent Test**: Open the profiles of a coach, a non-coach, a deleted user and an unknown handle.

### Tests for User Story 7 (write first, must fail)

- [X] T067 [P] [US7] Write `apps/api/tests/publicProfile.test.ts`: header values, handle in any case; `coach` null without active trainees, and deleted trainees not counted; at most 6 featured, most copied first, null when switched off; same 404 for deleted and unknown; no email, phone or private program anywhere in the response; Hub `by` filter with its totals
- [X] T068 [P] [US7] Write `apps/web/tests/publicProfile.test.tsx`: each section present and absent; "Share profile" copies the link; login and return through `next`; `next` with another site is ignored; not found; author links on the Hub, none for deleted authors; the removable user filter
- [X] T069 [P] [US7] Dump nodes 10070, 10377, 14582 and 14900, add them to `targets.009.json` through `apps/web/tests/visual/extract-targets009.ts`, and extend `seed009.ts` and `scenes009.ts`. Confirm that they fail

### Implementation for User Story 7

- [X] T070 [US7] Create `packages/shared/src/schemas/profile.ts` with the types of contracts/api.md and export it
- [X] T071 [US7] Add `GET /profiles/:handle` to `apps/api/src/modules/users/{routes,service}.ts`, reusing the Hub card query. `reviews` is null until story 8
- [X] T072 [US7] Add the `by` filter to `apps/api/src/modules/hub/service.ts` and to `apps/web/src/routes/Hub.tsx`
- [X] T073 [US7] Send visitors to `/login?next=` from `apps/web/src/routes/RequireAuth.tsx` and honour it after login in `PublicOnly.tsx`, only for paths starting with a single "/" (research R13)
- [X] T074 [US7] Create `apps/web/src/components/profile/ProfileHeader.tsx`, `apps/web/src/api/profile.ts` and `apps/web/src/routes/PublicProfile.tsx` with its loading blocks, on route `/:handle` limited to "@" (research R13). Check the handles `vite`, `fs` and one with a dot on the development server
- [X] T075 [US7] Link authors to their profile in `apps/web/src/components/hub/ProgramCard.tsx`

**Checkpoint**: Profiles work, without reviews and requests.

---

## Phase 11: User Story 8 - Review a coach (Priority: P3)

**Goal**: Trainees coached for 28 days or more review their coach.

**Independent Test**: Trainees with 27 and 28 days; write, edit and remove a review.

### Tests for User Story 8 (write first, must fail)

- [X] T076 [P] [US8] Write `apps/api/tests/reviews.test.ts`: time coached with one, overlapping and separate links; 27 days is 403 and 28 is accepted, also after coaching ended; one per pair, edit, remove; stars required, text at most 500; average, breakdown and order; deleted authors left out; nothing sent when switched off; never on oneself
- [X] T077 [P] [US8] Write `apps/web/tests/reviews.test.tsx`: breakdown, first 4 and "See all", time coached wording, the button only for those who can, the form with the program named, edit and remove

### Implementation for User Story 8

- [X] T078 [P] [US8] Create `apps/api/src/lib/access/coachedTime.ts` (research R14)
- [X] T079 [US8] Add the review routes to `apps/api/src/modules/coaching/{routes,service}.ts`, and `reviews`, `viewer.canReview` and `viewer.review` to the profile
- [X] T080 [US8] Create `apps/web/src/components/ui/rating.tsx` (node 9032) and `ReviewCard.tsx` (9060), `RatingBreakdown.tsx` and `ReviewDialog.tsx` in `apps/web/src/components/profile/`, and use them in `routes/PublicProfile.tsx`

**Checkpoint**: Coaches have a rating.

---

## Phase 12: User Story 9 - Request coaching (Priority: P3)

**Goal**: Ask a coach for coaching, and answer requests from Trainees.

**Independent Test**: Send, cancel, resend, accept one and decline another.

### Tests for User Story 9 (write first, must fail)

- [X] T081 [P] [US9] Write `apps/api/tests/coachingRequests.test.ts`: refused when switched off, to oneself and when already coached; one pending, also with simultaneous requests; cancel and resend; only the coach answers; accept creates the coached copy and resolves together, or neither; only programs the coach owns and does not coach on; a direct trainee share resolves the request; requests of deleted users are not listed
- [X] T082 [P] [US9] Extend `apps/web/tests/traineeList.test.tsx`, `sidenav.test.tsx` and `publicProfile.test.tsx`: "Request coaching" and "Request sent"; the requests section; the Trainees link and screen with requests and no trainees; the accept dialog, also without programs

### Implementation for User Story 9

- [X] T083 [US9] Move the creation of a coached copy and its share from `apps/api/src/modules/shares/service.ts` to `coaching/service.ts`, used by both, and resolve pending requests there (research R15)
- [X] T084 [US9] Add the request routes and `requests` in `GET /coaching/trainees` to `apps/api/src/modules/coaching/{routes,service}.ts`, and `viewer.canRequest` and `requestId` to the profile
- [X] T085 [P] [US9] Add the request button to `apps/web/src/components/profile/ProfileHeader.tsx`
- [X] T086 [US9] Create `CoachingRequests.tsx` and `AcceptRequestDialog.tsx` in `apps/web/src/components/trainees/`. Use them in `routes/TraineeList.tsx`, whose redirect now also needs no requests, and update the condition in `components/shell/Sidenav.tsx`

**Checkpoint**: Every story is complete.

---

## Phase 13: Polish and cross-cutting concerns

- [X] T087 Run `pnpm visual:009` and fix every remaining difference, or record it in `apps/web/tests/visual/accepted.009.json`. The audit must pass from 390 to 1920 px
- [X] T088 Prepare the side by side review of every frame and undrawn surface in `specs/009-hub-public-profiles/review/`, as in 007, and get the design owner's decision on each proposed difference (SC-007, SC-009)
- [X] T089 [P] Update `README.md`: visibility, copying, Hub, ending coaching, profiles and the upgrade to `0008`
- [X] T090 Run typecheck, all tests and every step of `specs/009-hub-public-profiles/quickstart.md`, including the upgrade check, and record the result there

---

## Phase 14: History hashes include the program's id (FR-013a, FR-013b)

**Goal**: Identical programs can be created, copied and assigned. Existing histories stay verifiable.

**Independent Test**: The "History hashes" paragraph of quickstart.md.

### Tests: write first, must fail

- [X] T091 [P] In `apps/api/tests/hash.test.ts`, expect a different `historyHash` for a different program id
- [X] T092 [P] In `apps/api/tests/programs.test.ts`, `copy.test.ts` and `shares.test.ts`: the same empty program created twice, copied twice by a visitor and by its owner, and assigned to two trainees. All succeed and each history verifies. Publishing two identical programs is still refused
- [X] T093 [P] Write `apps/api/tests/rehashHistory.test.ts` with entries hashed by the old formula: several entries, a changed owner, a deleted program. Only `hash` and `prevHash` change and every history verifies; a second run changes nothing; one altered history stops it with nothing changed and the program named; an empty database is marked as done
- [X] T094 Run T091 to T093, confirm that they fail for the expected reason, and record the output in `specs/009-hub-public-profiles/first-failure-hashes.md`

### Implementation

- [X] T095 Add `UpgradeStep` to `prisma/schema.prisma` and create `prisma/migrations/0009_history_program_id/migration.sql`
- [X] T096 Add `programId` to `apps/api/src/lib/hash/historyHash.ts` and to its two uses in `apps/api/src/modules/history/service.ts`
- [X] T097 Add `rehashHistory()` to `apps/api/src/modules/history/service.ts` and create `prisma/rehashHistory.ts`. Run it in `docker/docker-compose.yml` after `migrate deploy` and before `convertHistory.ts`. Describe the upgrade in `README.md`: back up first, and what to do if it stops (R18)
- [X] T098 Run typecheck, all tests and the "History hashes" steps of `specs/009-hub-public-profiles/quickstart.md`, upgrading a database made by commit `01403ba`, and record the result there

**Checkpoint**: No two programs share a history hash, and every old history verifies.

---

## Phase 15: The coach's name instead of their email (FR-035a)

**Independent Test**: As a trainee, open a coached program, end coaching and read the notice, with and
without a display name for the coach. No email of the coach is shown or sent.

- [X] T099 [P] In `apps/api/tests/coaching.test.ts`, expect the coach's display name, or handle without one, in `access.coach` and `coachingEnded` for the coach, trainee, former coach and new owner, and no coach email in the trainee's response
- [X] T100 [P] Remove the accepted differences #4 and #18 from `apps/web/tests/visual/accepted.009.json`. Use names instead of emails for the coach in `apps/web/tests/{programHeader,endCoaching,sharing,copying}.test.tsx`
- [X] T101 Run T099 and `pnpm visual:009`, confirm that they fail for the expected reason, and record it in `specs/009-hub-public-profiles/first-failure-coach-name.md`
- [X] T102 Return the name from `apps/api/src/lib/access/programAccess.ts`, and let long names wrap in the header, dialog and notice
- [X] T103 Run typecheck, all tests and `pnpm visual:009`, update `review/`, and record the result in `specs/009-hub-public-profiles/quickstart.md`

**Checkpoint**: The trainee's program screens match the frames without exceptions for the coach's name.

---

## Dependencies & Execution Order

- **Phase 1 → Phase 2 → stories.** Phase 2 blocks every story.
- **US1 → US2**: copying depends on visibility. They ship together.
- **US3** needs US1. Its orders by copies and stars are tested with inserted rows, so it does not wait
  for US2 or US5.
- **US4** needs US3 for the filter; tags and description need only US1.
- **US5** needs US1. **US6** needs only Phase 2, but shares `ProgramHeader.tsx` with US1 to US5.
- **Part A** merges into `main` first. **Phase 9** needs the account feature in `main` too.
- **US7 → US8 and US9**, which are independent of each other apart from `ProfileHeader.tsx` and the
  coaching module.
- **Phase 14** needs every story, because it changes the history they all write. T091 to T094 come
  first. T097 needs T095 and T096.
- **Phase 15** needs US6 and the display names of the account feature.

Within a story: tests, then API, then web. Tasks that share `ProgramHeader.tsx`, `ProgramDetail.tsx`,
`draftReducer.ts` or `programs/service.ts` are never [P].

## Parallel Examples

- **Phase 2**: the four test files; then `planView.ts` beside the schema work.
- **US1**: the three test tasks; then `VisibilitySelect.tsx` and `ConfirmDialog.tsx` beside the API.
- **US2**: the three test tasks; then the notice beside `copyProgram`.
- **US3**: `api/hub.ts` and the cards, once `schemas/hub.ts` exists.
- **US4**: `tag-input.tsx` and `DescriptionField.tsx`.
- **US5**: the rating components beside the routes.
- **US6**: the three test tasks.
- **US7, US8, US9**: the test tasks of each; `coachedTime.ts`; the request button.

## Implementation Strategy

- **MVP**: Phases 1 to 4 (US1 and US2). US1 alone would leave the old copying rules in place, which
  contradict R-06.
- **Then** US3 makes programs findable, and US4 to US6 follow in any order.
- **Stop at Phase 9** until the account feature is merged.
- Commit after each phase, once its tests pass.
