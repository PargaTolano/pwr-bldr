---

description: "Task list for feature 007: progress dashboard, trainee list and app-wide sidenav"
---

# Tasks: Progress Dashboard, Trainee List and App-Wide Sidenav

**Input**: Design documents from `/specs/007-trainee-progress-dashboard/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/api.md, contracts/ui.md,
quickstart.md

**Tests**: Included. The spec requires the visual check to be written first and to fail first
(FR-048), and quickstart.md names the API and web test files. Within each story, tests come before
implementation and must fail before it.

**Organization**: Tasks are grouped by user story. US1, US2 and US3 are all P1 and share one
screen; they are delivered as three increments of the same dashboard.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: Can run in parallel (different files, no dependencies on incomplete tasks)
- **[Story]**: User story from spec.md (US1–US7)

## Path Conventions

pnpm monorepo: `apps/api/src`, `apps/api/tests`, `apps/web/src`, `apps/web/tests`,
`packages/shared/src`, `prisma/`, `docker/`. Paths are from the repository root.

**Naming note**: `apps/web/tests/progress.test.ts` already exists (program completion summary), so the
dashboard's web test is `apps/web/tests/progressDashboard.test.tsx`. The quickstart calls it
`progress.test.tsx`; T088 updates the quickstart to match.

---

## Phase 1: Setup (Shared Infrastructure)

**Purpose**: The visual check for 007, written first so it fails on today's app (FR-048), plus
the one new dependency.

- [X] T001 Add `recharts` to `apps/web/package.json` and add the shadcn/ui Chart component as `apps/web/src/components/ui/chart.tsx` (research R10); run `pnpm install` so `pnpm-lock.yaml` updates
- [X] T002 [P] Dump the design pages "Trainee Dashboard" (node 5546) and "Trainees" (7614), and the frames "Sidenav — states" (7506) and "Nav drawer · Mobile" (7465), with figcraft `get_node` at depth 14 from `pwr-bldr-ux.figcraft`. Run `apps/web/tests/visual/extract-targets.ts` on the dumps to write `apps/web/tests/visual/targets.007.json` (research R12). Do not change `targets.json`
- [X] T003 [P] Create `apps/web/tests/visual/accepted.007.json` with the three entries in contracts/ui.md "Accepted differences". The workspace switcher and the extra breakdown-table rows are "accepted". The contradictory drawn numbers are "proposed, needs design owner"
- [X] T004 [P] Create `apps/web/tests/visual/seed007.ts`. Seed through the API, as `seed.ts` does: the coach `coach@example.com`, the trainees `trainee@example.com` (FB X3), `alex@example.com` (UL UFB) and `sam@example.com` (FB X3), each with an active TRAINEE share; Barbell Bench Press (Reps, Weight, RPE) over Sep 28 – Dec 20, 2026 for `@trainee`, built so the frame numbers come out ("36 sessions · 443 of 483 sets completed", 118.4 kg / +14.4 kg, 137.6 t / +12.1%, 92% / +3 pts, 7.6 / +0.2 vs plan 7.4, "WEEK OF DEC 7" 14.1 t / +6.0% / 42 sets, table rows Dec 14 – Nov 16); last sessions Dec 18 6:12 PM, Dec 17 7:40 AM and Dec 4 9:15 PM; a user with no trainees for "Trainee list · Empty". Then backdate `ExerciseSet.performedAt` with one SQL update over `DATABASE_URL` (research R12). Note each frame number it cannot reach for accepted.007.json
- [X] T005 [P] Create `apps/web/tests/visual/scenes007.ts` with the capture steps for the 10 frames in contracts/ui.md "Visual check (feature 007)": the widths 1440/390/216, the States sub-scenes (Daily 2-week, Monthly 6-month, Metric menu open, From ≥ To, empty window), a pointer hover on the "WEEK OF DEC 7" bar, the drawer opened with the "Open navigation" button, and undrawn surfaces (loading, error, sidenav on `/programs` and `/programs/:id`) for review by eye (FR-052)
- [X] T006 Add a `--feature 007` switch to `apps/web/tests/visual/run.ts`. With it, the runner uses `targets.007.json`, `accepted.007.json`, `seed007.ts` and `scenes007.ts`. It also fixes every browser context to `clock.setFixedTime("2026-12-20T12:00:00")` with `timezoneId: "UTC"`, and writes to `FRAMES_DIR` (research R5, R12). The 006 default path stays unchanged
- [X] T007 Update `docker/docker-compose.visual.yml` so the `visual` service takes `FEATURE` (default `006`), mounts `../specs/${FRAMES_SPEC:-006-restyle-design-system}/frames` on `/out`, and gets `DATABASE_URL` for the db service. Update `apps/web/tests/visual/Dockerfile` if its command needs `--feature "$FEATURE"`
- [X] T008 Add the root script `"visual:007"` to `package.json`. Copy `visual`, but use Compose project `pwr-bldr-visual-007` and pass `FEATURE=007 FRAMES_SPEC=007-trainee-progress-dashboard`
- [X] T009 Run `pnpm visual:007` on the current app and confirm it fails on every frame. Keep the failing `specs/007-trainee-progress-dashboard/frames/report.md` as the first-failure record (FR-048)
- [X] T010 [P] Document the 007 suite in `apps/web/tests/visual/README.md`: the target pages and frames, how to regenerate `targets.007.json`, `pnpm visual:007`, the fixed clock and the SQL backdating

**Checkpoint**: The 007 visual check runs in Compose and fails on all 10 frames.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: The performed date, the shared schemas and the scope rules. Every story needs them.

**⚠️ CRITICAL**: No user story work can begin until this phase is complete.

### Tests (write first, must fail)

- [X] T011 [P] Write `apps/api/tests/performedAt.test.ts`. On both `PATCH /programs/:id/sets/:setId/feedback` and `PUT /programs/:id/content`, cover every transition in data-model.md: Pending → Completed or Attempted sets it to the transaction's time; Completed ↔ Attempted leaves it unchanged; back to Pending sets it to null; a new set saved as Completed or Attempted gets it set; a copied program's sets are null. Also check that the client cannot set `performedAt`, that responses keep their shape, and that history snapshots and hashes are unchanged (research R2)
- [X] T012 [P] Write `apps/api/tests/backfillPerformedAt.test.ts`: a set's date comes from the `createdAt` of the last history entry where its id went from Pending (or absent) to Completed or Attempted; a set with no such entry stays null; a second run changes nothing; history rows are not modified (research R3)
- [X] T013 [P] Write `apps/api/tests/progressAccess.test.ts` against the scope helpers in T020 (research R6, R7, SC-007). Own scope: owned programs without an active TRAINEE share, plus programs with the viewer's active TRAINEE share; FULL and VIEW_COPY shares and deleted programs excluded. Coach scope: only the coach's programs with an active TRAINEE share to that trainee. After the share is revoked (R-09), the sets move to the trainee's own scope. `isCoach` is true only for owners of a non-deleted program with an active TRAINEE share

### Implementation

- [X] T014 Add `performedAt DateTime? @db.Timestamptz(3)` and `@@index([blockExerciseId, performedAt])` to `ExerciseSet` in `prisma/schema.prisma`, and create `prisma/migrations/0006_performed_at/migration.sql` (nullable column plus index; no other table changes)
- [X] T015 Set and clear `performedAt` in `apps/api/src/modules/programs/service.ts`, on the feedback path (`writeFeedback`) and the owner path (`saveContent` → `writeTree`). `writeTree` recreates set rows with the same ids, so take the previous value from the rows loaded before the write, never from the client draft. Copies start null. Leave `performedAt` out of `toSnapshot` and out of every response (research R1, R2)
- [X] T016 Create `prisma/backfillPerformedAt.ts`, modelled on `prisma/convertHistory.ts`. It is idempotent and only processes Completed or Attempted sets whose `performedAt` is null. It walks each program's history in sequence order and copies the `createdAt` of the last Pending (or absent) → Completed/Attempted entry for that set id. Read history only (R-08, research R3)
- [X] T017 Run `prisma/backfillPerformedAt.ts` after `convertHistory.ts` in the `api` command of `docker/docker-compose.yml`, and add it to `include` in `apps/api/tsconfig.json`
- [X] T018 [P] Create `packages/shared/src/schemas/progress.ts` and export it from `packages/shared/src/index.ts`:
  - **Query schemas**:
    - `exerciseId`, `traineeId`: uuid.
    - `from`, `to`, `today`: `YYYY-MM-DD`. `from` must be before `to`, else a field error on `from`: "From must be before To".
    - `all`: optional `true`. Required: `from` unless `all`, `to`, and `timeZone` (a name `Intl.DateTimeFormat` accepts).
    - `granularity`: `day | week | month`.
    - The window may be at most 10 years.
  - **Response types**: `ExerciseOption` (`metrics` ⊆ `volume | topSet | reps | distance | time | power`), `Period`, `Summary`, `ProgressResponse`, `TraineeSummary`, `TraineesResponse`, as in contracts/api.md.
  - **`handleFromEmail`**: `"@"` + the email's local part (research R8).
- [X] T019 [P] Re-export the progress schemas from `apps/api/src/modules/programs/schema.ts` and `apps/api/src/modules/coaching/schema.ts`. These files only re-export from `packages/shared`
- [X] T020 Create `apps/api/src/lib/access/progressScope.ts` beside `programAccess.ts`:
  - `ownScopeProgramIds(userId)` and `coachScopeProgramIds(coachId, traineeId)`, following research R6.
  - `isCoach(userId)`.
  - `findTrainee(coachId, traineeId)`: returns null for anyone who is not the caller's trainee, so routes answer 404 "Trainee not found.". Logically deleted trainees are included (research R7, R-13).
- [X] T021 Create `apps/api/src/lib/calc/progress.ts` with `loadPerformedSets(programIds, exerciseId)`. It returns `PerformedSet` rows (data-model.md) from Completed or Attempted sets with a non-null `performedAt`. For each column type (reps, weight kg, distance m, time s, power W, RPE) it takes the performed value; on Completed sets only, an empty one falls back to the planned cell's stored `value` (FR-008). It also returns `prescribedRpe` from the block's RPE column's planned value, with no RIR conversion (research R9)

**Checkpoint**: T011–T013 pass. The performed date is recorded and backfilled. Scope and inputs are ready.

---

## Phase 3: User Story 1 - See my own progress on one exercise (Priority: P1) 🎯 MVP

**Goal**: A signed-in user opens `/progress`, picks an exercise and sees their combined results
across every program they train in.

**Independent Test**: Seed one user with Completed and Attempted sets on one exercise in two
programs and several weeks. Open Progress and check the exercise list, the header and the per-week
values against hand calculations. Check that nothing on the screen edits data.

### Tests for User Story 1 (write first, must fail)

- [X] T022 [P] [US1] Write `apps/api/tests/progressCalc.test.ts` (part 1) on a hand-calculated fixture covering:
  - FR-008: the planned fallback on Completed sets, and no fallback on Attempted sets.
  - Pending sets ignored.
  - Est. 1RM only for 1–20 reps and weight > 0, through `estimateOneRepMax`.
  - Volume = Σ reps × weight, only over sets with both values.
  - Top set: the heaviest weight, ties going to more reps.
  - Total reps, distance and time are sums; power is the mean of sets that have it.
  - Sessions are distinct local days in `timeZone`.
  - Weeks run Monday to Sunday.
  - Every period in the window is returned, and an empty period's values are null.
- [X] T023 [P] [US1] Write the own-progress route tests in `apps/api/tests/progressRoutes.test.ts`:
  - `GET /progress/exercises` lists only exercises with performed sets in scope, sorted by name, with their `metrics`.
  - `GET /progress` combines two programs and answers 404 "Exercise not found." for an out-of-scope exercise.
  - Both routes answer 401 without a session.
  - Neither has a write route.
- [X] T024 [P] [US1] Write the US1 cases in `apps/web/tests/progressDashboard.test.tsx`:
  - The exercise select lists the API's exercises, and the first one is the default.
  - The header reads "{n} sessions · {c} of {p} sets completed · {from} – {to}".
  - The screen has no edit controls.
  - The "No sets logged in this window" message appears with no "Show all time" button when the user has no performed sets.

### Implementation for User Story 1

- [X] T025 [US1] Implement the periods and the summary in `apps/api/src/lib/calc/progress.ts`, as pure functions. `buildPeriods(sets, window, granularity, timeZone)` returns one row per day, Monday week or month in the window, with the Period fields of data-model.md. `summarize(periods)` returns the sessions, completed and performed counts. The rules are in research R9
- [X] T026 [US1] Add `listProgressExercises(programIds)` and `getProgress(programIds, query)` to `apps/api/src/modules/programs/service.ts`, built on `progressScope.ts` and `lib/calc/progress.ts`. Metric options follow research R9: volume and top set need Weight and Reps; total reps needs Reps; distance, time and power need their own columns
- [X] T027 [US1] Add `GET /progress/exercises` and `GET /progress` to `apps/api/src/modules/programs/routes.ts`. They need a session, validate input with the shared schemas, and answer 400 with field errors or 404 "Exercise not found." (contracts/api.md)
- [X] T028 [P] [US1] Create `apps/web/src/api/progress.ts` with TanStack Query hooks `useProgressExercises()` and `useProgress(query)`. The browser sends `timeZone` from `Intl.DateTimeFormat().resolvedOptions().timeZone` (research R5)
- [X] T029 [P] [US1] Create `apps/web/src/lib/progressFormat.ts` with "—" for null values (FR-022), number and date-range formatting for the header ("Sep 28 – Dec 20, 2026"), and the period labels for days, weeks and months
- [X] T030 [US1] Create `apps/web/src/routes/Progress.tsx`, the dashboard page. It shows the page header with the title and summary line, an Exercise select (disabled when there are no exercises), and a read-only body. Loading uses skeletons in surface colours, and errors use the constitution's friendly message (contracts/ui.md)
- [X] T031 [P] [US1] Create `apps/web/src/components/progress/ProgressEmpty.tsx` with "No sets logged in this window", "Pick a longer time window, or mark sets done in a program." and an optional Secondary "Show all time" button
- [X] T032 [US1] Register `/progress` under `RequireAuth` in `apps/web/src/routes.tsx` (in Phase 9 it moves under the AppShell layout route)

**Checkpoint**: `/progress` shows the user's exercises and header counts, combined across programs. T022–T024 pass for US1.

---

## Phase 4: User Story 2 - Filter the dashboard (Priority: P1)

**Goal**: Exercise, Daily/Weekly/Monthly, From/To and 4W/12W/6M/1Y/All filters, plus the weight and
distance units, drive every number on the page.

**Independent Test**: Change each filter and check that the header, tiles, charts and table update.
From ≥ To shows the field error and keeps the last valid results. Switching units changes only the
display.

### Tests for User Story 2 (write first, must fail)

- [X] T033 [P] [US2] Add the window cases to `apps/api/tests/progressCalc.test.ts`:
  - `all=true` starts at the first performed date in scope.
  - The previous window has the same number of days and ends the day before `from`; with All there is none.
  - A partial period contains `to` before its last day.
  - Granularities `day` and `month`.
  - Contracts: 400 when From ≥ To, on an invalid time zone, or on a window over 10 years.
- [X] T034 [P] [US2] Add the filter cases to `apps/web/tests/progressDashboard.test.tsx`:
  - Quick ranges set From and To to end today, with the clock faked.
  - Editing From or To clears the range.
  - From ≥ To shows "From must be before To" on From and sends no new request.
  - The From ≥ To error comes from the shared schema: a window over 10 years is refused with its own message.
  - Granularity changes the period labels.
  - Switching between kg and lbs changes the displayed weights only, and the program screens share the preference.
  - Filters survive a reload through the query string (`exercise`, `by`, `from`, `to`, `range`).

### Implementation for User Story 2

- [X] T035 [US2] Implement the window resolution in `apps/api/src/lib/calc/progress.ts`: `all` from the first performed date, the previous window and the `partial` flag (data-model.md "Window" and "Period")
- [X] T036 [P] [US2] Create `apps/web/src/lib/progressWindow.ts` to resolve quick ranges (4W, 12W, 6M, 1Y, All) and "today" in the browser's local time zone, and to read and write the dashboard query string. The defaults are the first exercise, Weekly and 12W (contracts/ui.md, research R5). It checks the window with the shared schema from `packages/shared/src/schemas/progress.ts` (T019), so the browser and the API apply the same rules: "From must be before To" and a window of at most 10 years
- [X] T037 [US2] Create `apps/web/src/components/progress/Filters.tsx` with the Exercise select, the Aggregate segmented control (Daily/Weekly/Monthly), From and To date fields with the field error from the shared schema's parse result (T019) shown on From (do not write the check again by hand), and the Range segmented control (4W/12W/6M/1Y/All). Use the Design System's `segmented`, `native-select`/`select-menu` and `input` components from `apps/web/src/components/ui/`. In the Exercise select: Long text is cut off with an ellipsis as drawn, and the full text stays available as the element's `title` and accessible name.
- [X] T038 [US2] Wire the filters and the Weight and Distance unit selects into `apps/web/src/routes/Progress.tsx`. Reuse `apps/web/src/components/UnitSelectors.tsx` and `apps/web/src/lib/displayPreferences.ts`, so the unit preference is the device-level one from feature 004 (FR-013), and convert with `packages/shared/src/schemas/units.ts`. Keep the last valid window while From ≥ To. "Show all time" sets the range to All and is hidden when it is already All

**Checkpoint**: Every filter changes the request and the display. Units are shared with the program screens.

---

## Phase 5: User Story 3 - Read the summary and charts (Priority: P1)

**Goal**: Four stat tiles and four charts (estimated 1RM, metric histogram with tooltip, set
outcomes, effort) as drawn.

**Independent Test**: With the seeded data and the date fixed to Dec 20, 2026, check each tile value
and change, each chart point and the tooltip on "WEEK OF DEC 7" against hand calculations.

### Tests for User Story 3 (write first, must fail)

- [X] T039 [P] [US3] Add the summary cases to `apps/api/tests/progressCalc.test.ts`:
  - `e1rm` is the best period value in the window, and `e1rmChange` is last minus first period with data. The fixture must have a later period weaker than the best.
  - `volumeChange` is a percentage against the previous window.
  - `completionRate` is a percentage, and `completionChange` is in points.
  - `rpe` and `prescribedRpe` are means over sets that have both.
  - A period's `volumeChange` is null when either side is null or zero.
  - Every change is null with All.
- [X] T040 [P] [US3] Add the chart and tile cases to `apps/web/tests/progressDashboard.test.tsx`:
  - The tiles show "118.4 kg / +14.4 kg in window", "137.6 t / +12.1% vs prior 12 weeks", "92% / +3 pts" and "7.6 / +0.2 vs plan 7.4", using the fixture values.
  - Volume reads "k lb" in lbs.
  - The metric menu offers only the metrics in `metrics`.
  - The bar tooltip opens on hover and on keyboard focus, showing the period, value, change and number of sets.
  - Empty periods render as gaps, not 0.

### Implementation for User Story 3

- [X] T041 [US3] Implement `summarize` in full in `apps/api/src/lib/calc/progress.ts`. It returns `e1rm`, `e1rmChange`, `volumeKg`, `volumeChange`, `completionRate`, `completionChange`, `rpe`, `prescribedRpe`, and each period's `volumeChange` (data-model.md "Summary", research R9). `getProgress` in `apps/api/src/modules/programs/service.ts` runs it on both the window and the previous window
- [X] T042 [P] [US3] Extend `apps/web/src/lib/progressFormat.ts`:
  - Volume in tonnes ("137.6 t") for kg, and "k lb" for lbs.
  - Percentage changes ("+12.1%", "−3.5%"), using the minus sign "−".
  - Points ("+3 pts").
  - RPE difference ("+0.2 vs plan 7.4").
  - Top set ("102.5 kg × 5").
- [X] T043 [P] [US3] Create `apps/web/src/components/progress/StatTiles.tsx`: EST. 1RM, VOLUME LOAD, SETS COMPLETED and AVG RPE, each with its change line. They sit in one row on desktop and 2 × 2 on mobile
- [X] T044 [P] [US3] Create `apps/web/src/components/progress/E1rmChart.tsx`, the "Estimated 1RM" line chart. It plots the best set per period, highlights the best value in the window, and leaves a gap for each empty period. It uses `components/ui/chart.tsx` with fixed margins, explicit ticks and custom dot and tick renderers (research R10)
- [X] T045 [P] [US3] Create `apps/web/src/components/progress/MetricChart.tsx`, a histogram with the Metric menu listing only the supported metrics: volume load, top set weight, total reps, distance, time and power. Its bar tooltip shows "{PERIOD LABEL}", the value, "vs previous" and "Sets". The tooltip opens on hover and on keyboard focus of a bar, and each bar has an accessible name
- [X] T046 [P] [US3] Create `apps/web/src/components/progress/OutcomesChart.tsx`, "Set outcomes", which shows Completed and Attempted per period
- [X] T047 [P] [US3] Create `apps/web/src/components/progress/EffortChart.tsx`, "Effort · RPE", which shows performed and prescribed RPE per period
- [X] T048 [US3] Place the tiles and charts in `apps/web/src/routes/Progress.tsx` in the drawn order: tiles, Estimated 1RM, metric histogram, then Set outcomes and Effort · RPE side by side on desktop. On mobile they stack in one column (FR-045)

**Checkpoint**: The full P1 dashboard is in place: own data, filters, tiles and charts (MVP).

---

## Phase 6: User Story 4 - Read period by period in the table (Priority: P2)

**Goal**: The breakdown table lists every period, newest first. Mobile shows a reduced set of columns.

**Independent Test**: Compare each row with the charts and with hand calculations. Missing values
read "—". At 390 px only Period, Volume, vs previous and Est. 1RM are shown.

### Tests for User Story 4 (write first, must fail)

- [X] T049 [P] [US4] Add the table cases to `apps/web/tests/progressDashboard.test.tsx`:
  - The title follows the granularity: "Week by week", "Day by day" or "Month by month".
  - Rows run newest first, and every period is listed.
  - The columns are Week, Sessions, Sets ("40/43"), Volume ("13.6 t"), vs previous ("−3.5%"), Top set, Est. 1RM and Avg RPE.
  - Missing values read "—", never 0.
  - Mobile shows only the 4 columns.

### Implementation for User Story 4

- [X] T050 [US4] Create `apps/web/src/components/progress/BreakdownTable.tsx`. It reverses `periods`, uses `apps/web/src/components/ui/table.tsx`, formats values with `progressFormat.ts`, and shows the reduced column set below 768 px (FR-029, FR-045)
- [X] T051 [US4] Add the breakdown table under the charts in `apps/web/src/routes/Progress.tsx`

**Checkpoint**: The table matches the charts row by row.

---

## Phase 7: User Story 5 - Coach sees the trainee list (Priority: P2)

**Goal**: The `/trainees` screen lists the coach's trainees with their last session, status and
4-week completion, plus counts, filters and search.

**Independent Test**: Seed a coach with a this-week trainee, an active one and an inactive one.
Check the order, the counts, the All / This week / Inactive filters, case-insensitive search, the
"% done" values and the empty state.

### Tests for User Story 5 (write first, must fail)

- [X] T052 [P] [US5] Write `apps/api/tests/trainees.test.ts` for `GET /coaching/trainees?today&timeZone`:
  - Each trainee appears once, with every coached program.
  - Order: `lastSessionAt` descending, nulls last, ties by handle.
  - `trainedThisWeek` means a performed set from the Monday of `today`'s week through `today`. Test a Monday `today` and a Sunday `today`.
  - `inactive` means no performed set in the last 14 days, including trainees who never trained.
  - `completionRate` covers the last 28 days including `today`, and is null when inactive.
  - `counts` holds all, this week and inactive.
  - Only sets in the coach's programs count.
  - A logically deleted trainee is still listed with `deleted: true`.
  - A non-coach gets `isCoach: false` and an empty list.
  - The route answers 401 without a session.
- [X] T053 [P] [US5] Write `apps/web/tests/traineeList.test.tsx`:
  - The header reads "{n} trainees · {m} trained this week".
  - Each filter shows its count.
  - Search matches part of a handle or email, ignoring case, and "No trainees match" keeps the search term.
  - Each row shows the avatar initial, handle, the "{p}% done" or "Inactive" pill, email, program and last session date and time.
  - Mobile shows cards.
  - A 60-character email is cut off and its full text is still in the accessible name.
  - The empty state "No trainees yet" has "Go to programs", which opens `/programs`.
  - A non-coach is redirected to `/programs`.

### Implementation for User Story 5

- [X] T054 [US5] Add `listTrainees(coachId, today, timeZone)` to `apps/api/src/modules/coaching/service.ts`, using `progressScope.ts`. It returns `TraineeSummary` as defined in data-model.md, with the handle from `handleFromEmail`
- [X] T055 [US5] Add `GET /coaching/trainees` to `apps/api/src/modules/coaching/routes.ts`. It requires a session, validates `today` and `timeZone` with the shared schema, and returns `{ isCoach, counts, trainees }` as defined in contracts/api.md. Check that the coaching router is mounted in `apps/api/src/app.ts`
- [X] T056 [P] [US5] Create `apps/web/src/api/coaching.ts` with `useTrainees()`. It sends `today` and `timeZone` from the browser and exposes `isCoach` for the sidenav
- [X] T057 [P] [US5] Create `apps/web/src/lib/handle.ts`. It re-exports `handleFromEmail`, and its `initials(handle, count)` gives two letters for the session bar ("CO") and one for trainee rows ("T"), as described in research R8
- [X] T058 [P] [US5] Create `apps/web/src/components/trainees/TraineeFilters.tsx`, which holds the All / This week / Inactive segmented control with counts and the "Search trainees" search field (`components/ui/search-field.tsx`)
- [X] T059 [P] [US5] Create `apps/web/src/components/trainees/TraineeTable.tsx` with the columns Trainee (avatar, handle, "{p}% done" or "Inactive" pill), Email, Program, and "Last session ↓" (a date line and a time line, "—" if the trainee never trained). Rows link to `/trainees/:id`. Long text is cut off with an ellipsis as drawn, and the full text stays available as the element's `title` and accessible name.
- [X] T060 [P] [US5] Create `apps/web/src/components/trainees/TraineeCard.tsx`, the mobile card, which shows the same fields as a desktop row (FR-046). Long text is cut off with an ellipsis as drawn, and the full text stays available as the element's `title` and accessible name.
- [X] T061 [US5] Create `apps/web/src/routes/TraineeList.tsx`. It shows the header and summary line, filters and search applied in the browser, the table from 768 px up and cards below, "No trainees match", and the empty state "No trainees yet" / "Share a program with trainee permissions to start coaching." with a Primary "Go to programs" button. It redirects non-coaches to `/programs`
- [X] T062 [US5] Register `/trainees` under `RequireAuth` in `apps/web/src/routes.tsx`

**Checkpoint**: A coach can see, filter and search their trainees. Non-coaches cannot reach the list.

---

## Phase 8: User Story 6 - Coach opens a trainee's dashboard (Priority: P2)

**Goal**: `/trainees/:traineeId` shows the dashboard for that trainee, limited to the programs the
coach coaches for them.

**Independent Test**: Seed a trainee with sets in a coached program and in an uncoached one. Open
them from the list and check that only the coached sets and exercises count. Another user gets
"Trainee not found.".

### Tests for User Story 6 (write first, must fail)

- [X] T063 [P] [US6] Add the coach-route cases to `apps/api/tests/trainees.test.ts`:
  - `GET /coaching/trainees/:traineeId/progress/exercises` and `/progress` count only the coached programs.
  - The response includes `trainee` with `deleted`.
  - A non-coach, another coach or an unknown id gets 404 "Trainee not found." with no data.
  - After the share is revoked, the coach gets 404 (SC-007).
- [X] T064 [P] [US6] Write `apps/web/tests/traineeProgress.test.tsx`:
  - The header shows `@handle` and an "All trainees" button, which opens `/trainees`.
  - The filters, tiles, charts and table match the own-dashboard behaviour.
  - A 404 shows "Trainee not found." and no data.
  - A deleted trainee shows the R-13 notice at the top.

### Implementation for User Story 6

- [X] T065 [US6] Add `listTraineeProgressExercises(coachId, traineeId)` and `getTraineeProgress(coachId, traineeId, query)` to `apps/api/src/modules/coaching/service.ts`. They reuse `coachScopeProgramIds`, `findTrainee` and the `lib/calc/progress.ts` pipeline, and add `trainee` to the response
- [X] T066 [US6] Add `GET /coaching/trainees/:traineeId/progress/exercises` and `GET /coaching/trainees/:traineeId/progress` to `apps/api/src/modules/coaching/routes.ts`. They use the same query validation as own progress and answer 404 "Trainee not found." (contracts/api.md)
- [X] T067 [US6] Extend `apps/web/src/api/progress.ts` with an optional `traineeId`, so the hooks call the coaching routes when it is set
- [X] T068 [US6] Extract the dashboard body from `apps/web/src/routes/Progress.tsx` into `apps/web/src/components/progress/ProgressDashboard.tsx`. It takes a header slot and an optional `traineeId`, and `Progress.tsx` keeps its behaviour
- [X] T069 [US6] Create `apps/web/src/routes/TraineeProgress.tsx`. It renders `ProgressDashboard` for `:traineeId`, with `@handle` as the title and a Secondary "All trainees" button. It shows "Trainee not found." on 404, and shows the R-13 deleted-trainee notice first when `trainee.deleted` is true. Reuse the notice from `apps/web/src/routes/ProgramDetail.tsx` by moving it into a shared component, `apps/web/src/components/TraineeDeletedNotice.tsx`
- [X] T070 [US6] Register `/trainees/:traineeId` under `RequireAuth` in `apps/web/src/routes.tsx`

**Checkpoint**: Stories 1 to 6 work. Coaches see only their coached data.

---

## Phase 9: User Story 7 - Sidenav on every authenticated screen (Priority: P3)

**Goal**: An AppShell replaces the top bar on every authenticated route. It has a desktop rail, and
on mobile a top bar with a drawer.

**Independent Test**: Visit `/programs`, `/programs/:id` (owner, trainee, and view-and-copy),
`/progress`, `/trainees` and `/trainees/:id` at 1440 and 390 px. Check the highlighted link, the
session bar, Log out (with the unsaved-changes confirmation), the drawer focus behaviour, the R-13
notice at the top, and that every program screen action still works.

### Tests for User Story 7 (write first, must fail)

- [X] T071 [P] [US7] Write `apps/web/tests/sidenav.test.tsx`:
  - The links "Programs" and "Progress" always appear; "Trainees" appears only when `isCoach` is true.
  - The current section is highlighted: Trainees stays highlighted on `/trainees/:id`, and Programs on `/programs/:id`.
  - The session bar shows the initials "CO", "@coach" and the email.
  - Log out signs out, and asks first when there are unsaved changes, as the top bar did.
  - Below 768 px, the "Open navigation" button opens the drawer. The drawer traps focus, closes on Escape, a scrim click or navigation, and returns focus to the menu button.
  - `/login` and `/signup` have no sidenav.
- [X] T072 [US7] Replace the top-bar cases in `apps/web/tests/topBar.test.tsx` with the session-bar equivalents in `sidenav.test.tsx`, then delete `topBar.test.tsx`. Update `apps/web/tests/traineeDeleted.test.tsx` and `apps/web/tests/mobile.test.tsx` so they expect the sidenav and still expect the R-13 notice at the top of the content (FR-044)

### Implementation for User Story 7

- [X] T073 [P] [US7] Create `apps/web/src/components/shell/NavItem.tsx`: a link 44 px high with radius 8, padding 0/12, gap 8, an icon and Body text. Default is muted text with no fill; Selected uses the Design System v1.4.0 fill and text colour, with `aria-current="page"`
- [X] T074 [P] [US7] Create `apps/web/src/components/shell/SessionBar.tsx`. It has a top border, 12 px top padding and a 12 px gap. It shows a 36 px round avatar with the initials in Label, the handle in Body strong and the email in Caption muted, cut off with the full text kept. Below them is a full-width Secondary "Log out" button, 44 px high, with its icon in the danger colour
- [X] T075 [US7] Create `apps/web/src/components/shell/Sidenav.tsx`, a 216 px rail on the surface-sunken colour with a right border and 16/12 padding. It shows the brand row, then the links Programs (`/programs`), Progress (`/progress`) and Trainees (`/trainees`, only when `useTrainees().data.isCoach`), with 4 px between links, and the SessionBar pinned to the bottom. No workspace switcher is built (FR-056)
- [X] T076 [P] [US7] Create `apps/web/src/components/shell/MobileTopBar.tsx`, 56 px high with padding 0/16/0/8. It holds a 44 px menu button named "Open navigation", the mark, "pwr-bldr", "/" and the current section name. For the section name: Long text is cut off with an ellipsis as drawn, and the full text stays available as the element's `title` and accessible name.
- [X] T077 [US7] Create `apps/web/src/components/shell/NavDrawer.tsx`, a radix `Dialog` from `components/ui/dialog.tsx` that holds the Sidenav at 280 px over a black scrim at 64%. It closes on navigation and returns focus to the menu button
- [X] T078 [US7] Create `apps/web/src/components/shell/AppShell.tsx`. From 768 px it shows the sticky full-height rail and a content column; below 768 px it shows the MobileTopBar and NavDrawer. It moves the `<main data-slot="main">` padding and width rules out of `RequireAuth.tsx` and keeps them, and holds the logout flow with the unsaved-changes `ConfirmDialog`
- [X] T079 [US7] Change `apps/web/src/routes/RequireAuth.tsx` to render `AppShell` around `<Outlet />` in place of `TopBar`. Then put every authenticated route in `apps/web/src/routes.tsx` under it: `/programs`, `/programs/:id`, `/progress`, `/trainees` and `/trainees/:traineeId`
- [X] T080 [US7] Remove `TopBar` from authenticated screens. Check `apps/web/src/components/AuthPage.tsx` keeps its brand-only header without importing the sidenav. Delete `apps/web/src/components/TopBar.tsx` if nothing else uses it (Zero Shadow Code)
- [X] T081 [US7] Check that the R-13 deleted-trainee notice in `apps/web/src/routes/ProgramDetail.tsx` (via `TraineeDeletedNotice.tsx`) is the first element of the content column. Also check that every program screen function works the same inside the shell: editing, trainee view, view-and-copy, sharing, unit selectors and the unsaved-changes guard (FR-044, SC-006)

**Checkpoint**: All stories work inside the sidenav shell. The existing web tests pass.

---

## Phase 10: Polish & Cross-Cutting Concerns

**Purpose**: The visual pass, performance and documentation.

- [X] T082 Run `pnpm test` and `pnpm typecheck`, and fix every failure
- [X] T083 [P] Add a performance check to `apps/api/tests/progressCalc.test.ts`: one exercise with daily training for a year returns `GET /progress` in under 2 s (SC-004)
- [X] T084 Run `pnpm visual:007` and fix every geometry, colour, type, order and wording difference in the shell, progress and trainee components, until `specs/007-trainee-progress-dashboard/frames/report.md` lists only the entries in `accepted.007.json` (FR-050, SC-005)
- [X] T085 Fix every audit finding in the 007 report: no sideways scroll, clipping or overlap from 390 to 1920 px, and every control reachable by keyboard with a name and visible focus (FR-051)
- [X] T086 Record in `apps/web/tests/visual/accepted.007.json` any drawn number the seed cannot reach, with its reason. Mark it "proposed" until the design owner approves (FR-053)
- [ ] T087 Hand the design owner `specs/007-trainee-progress-dashboard/frames/` (frames, app screenshots and `undrawn/`) for side-by-side review. Record their acceptance of each new screen and of each proposed difference in `frames/report.md` (SC-008)
- [X] T088 [P] Update `specs/007-trainee-progress-dashboard/quickstart.md` with the final test file names (`progressDashboard.test.tsx`, `progressRoutes.test.ts`, `traineeProgress.test.tsx`), then run its manual checks in Compose (`docker compose -f docker/docker-compose.yml up --build`)
- [X] T089 [P] Add a note to `apps/web/tests/visual/README.md` that the 006 suite's targets still show the old top bar and must be regenerated in a later change (plan Risks, FR-054)

---

## Dependencies & Execution Order

### Phase Dependencies

- **Setup (Phase 1)** has no dependencies. T009 needs T002–T008.
- **Foundational (Phase 2)** depends on T001 only, since the visual check need not pass. It blocks every story.
- **US1 (Phase 3)** depends on Phase 2.
- **US2 (Phase 4) and US3 (Phase 5)** depend on US1, because they change the same `Progress.tsx` and `progress.ts`.
- **US4 (Phase 6)** depends on US1. Its table formatters come from US3's T042.
- **US5 (Phase 7)** depends on Phase 2 only. It can run in parallel with US1–US4.
- **US6 (Phase 8)** depends on US1–US3, which build the dashboard it reuses, and on US5, which builds the list and `coaching.ts`.
- **US7 (Phase 9)** depends on Phase 2. It needs `useTrainees` from T056 for the Trainees link, and the routes from T032, T062 and T070 to be moved under the shell. It can start in parallel with US1, and T079 is done last.
- **Polish (Phase 10)** depends on every story.

### Within Each Story

- Write the tests first and confirm they fail.
- Order: calculation, then service, then route, then web hook, then components, then the page, then the route registration.
- `apps/api/src/lib/calc/progress.ts` is edited in T021, T025, T035 and T041 in that order. Do not run these in parallel.
- `apps/web/src/routes/Progress.tsx` is edited in T030, T038, T048, T051 and T068 in that order.
- `apps/web/src/routes.tsx` is edited in T032, T062, T070 and T079 in that order.

### Parallel Opportunities

- Phase 1: T002, T003, T004, T005 and T010.
- Phase 2: the tests T011, T012 and T013, then T018 and T019 alongside T014–T017.
- US1: T022, T023 and T024 together, then T028, T029 and T031.
- US3: T042–T047, the five chart and tile components.
- US5: T052 and T053, then T056–T060.
- US7: T073, T074 and T076.
- Across stories: once Phase 2 is done, one developer can take US1→US4, a second US5, and a third US7.

---

## Parallel Example: User Story 3

```bash
# Tests together:
Task: "Summary cases in apps/api/tests/progressCalc.test.ts"            # T039
Task: "Chart and tile cases in apps/web/tests/progressDashboard.test.tsx" # T040

# Components together (separate files):
Task: "StatTiles in apps/web/src/components/progress/StatTiles.tsx"       # T043
Task: "E1rmChart in apps/web/src/components/progress/E1rmChart.tsx"       # T044
Task: "MetricChart in apps/web/src/components/progress/MetricChart.tsx"   # T045
Task: "OutcomesChart in apps/web/src/components/progress/OutcomesChart.tsx" # T046
Task: "EffortChart in apps/web/src/components/progress/EffortChart.tsx"   # T047
```

## Parallel Example: User Story 5

```bash
Task: "API tests in apps/api/tests/trainees.test.ts"                      # T052
Task: "Web tests in apps/web/tests/traineeList.test.tsx"                  # T053
Task: "Hooks in apps/web/src/api/coaching.ts"                             # T056
Task: "Handle helpers in apps/web/src/lib/handle.ts"                      # T057
Task: "TraineeTable in apps/web/src/components/trainees/TraineeTable.tsx" # T059
Task: "TraineeCard in apps/web/src/components/trainees/TraineeCard.tsx"   # T060
```

---

## Implementation Strategy

### MVP First (P1: User Stories 1–3)

1. Phase 1: the visual check is written, run, and fails.
2. Phase 2: the performed date, backfill, schemas and scope.
3. Phases 3–5: the own dashboard with filters, tiles and charts.
4. **Stop and validate**: run quickstart's manual checks for Progress, and the US1–US3 tests. `/progress` is reached by URL until US7.

### Incremental Delivery

1. Setup and Foundational give the failing visual check and the stored performed date.
2. US1–US3 add the own dashboard (MVP).
3. US4 adds the breakdown table.
4. US5 adds the trainee list.
5. US6 adds the coach view.
6. US7 adds the sidenav, which makes every new screen reachable and replaces the top bar.
7. Polish is the visual pass to zero unaccepted differences, followed by design owner acceptance.

### Notes

- Do not build the workspace switcher, a handle field, picture upload, export, or test-only API code. That would be Zero Shadow Code (FR-055, FR-056).
- Analytics stay in kg and m. The browser converts only for display (R-11).
- Commit after each task or checkpoint. The 006 suite is not run in this feature.

## Phase 11: Convergence

Do T091 before the visual fixes, so that it can verify them. T087 (design owner review) should follow this phase.

- [X] T090 CRITICAL: Give the selected item in `apps/web/src/components/shell/NavItem.tsx` the surface-raised fill and text label colour, and the avatar in `SessionBar.tsx` the secondary fill with text-coloured initials, as drawn per Constitution VI and Design System "Nav item", "Session bar" (contradicts)
- [X] T091 Extend the 007 visual check so it fails on the wording, type and colour differences it now passes: compare the text inside stat tiles, charts, filters, table cells and empty states, and capture the chart tooltip in the screenshot, in `apps/web/tests/visual/` per FR-050, SC-005 (partial)
- [X] T092 Set `accepted` entries #5, #6, #9 and #12 to proposed until the design owner approves them, narrow the broad masks (#5, #8), and remove #8, whose reason is wrong because the mobile frame draws shorter wording, in `apps/web/tests/visual/accepted.007.json` per FR-047, FR-053 (contradicts)
- [X] T093 Match the drawn dashboard wording on desktop and mobile: header summary, stat tile change lines (with "vs prior 12 weeks" on Sets completed, and the drawn delta colours), metric chart title and subtitle, "t" axis units, "Best 118.4 kg" label, legends, mobile chart subtitles and date field format, in `apps/web/src/components/progress/` per FR-047, FR-050 (contradicts)
- [X] T094 Match the drawn charts: bar widths, hovered bar colour, tooltip position and two-column layout, y-axis ticks, dashed Prescribed legend, and no overlap between axis labels, in `E1rmChart.tsx`, `MetricChart.tsx`, `OutcomesChart.tsx` and `EffortChart.tsx` per FR-047, FR-051 (contradicts)
- [X] T095 Match the drawn breakdown table (right-aligned numeric columns in the mono style, coloured "vs previous", one decimal as drawn) and stop "Est. 1RM" wrapping at 390 px, in `apps/web/src/components/progress/BreakdownTable.tsx` per FR-047, FR-045 (contradicts)
- [X] T096 Match the drawn filter row spacing, Aggregate and Range label style, and full-width segmented controls on mobile, in `apps/web/src/components/progress/Filters.tsx` per FR-047 (partial)
- [X] T097 Make the seed reproduce the drawn data (137.6 t, +12.1%, 92% done, weekly 1RM and RPE series, program name "FB X3", exercise name), and record each number that cannot be reached individually, in `apps/web/tests/visual/seed007.ts` and `accepted.007.json` per FR-049, T004, T086 (partial)
- [X] T098 Match the drawn empty trainee list: summary "No trainees yet" (now "0 trainees · trained this week"), solid surface card and Secondary button, in `apps/web/src/routes/TraineeList.tsx` per FR-047, Constitution VI (contradicts)
- [X] T099 Get a spec decision on who sees the empty trainee list: the app treats a coach as someone with at least one trainee and redirects everyone else, so the state cannot be reached outside tests per FR-037, US5/AC7 (partial). Decided 2026-12-22: drop the empty list and keep the redirect (spec Clarifications, FR-037); the screen, its test and its visual-check frame are removed, which supersedes T098
- [X] T100 Open the trainee's dashboard from anywhere on the row, not only the handle link, in `apps/web/src/components/trainees/TraineeTable.tsx` per US6/AC1, contracts/ui.md (partial)
- [X] T101 Use the drawn icons for Programs and Progress in `apps/web/src/components/shell/Sidenav.tsx` per FR-047 (contradicts)
- [X] T102 Match the drawn trainee rows: email text colour, "Inactive" pill colour, and on mobile the program avatar, one-line date and time and 8 px gap, in `apps/web/src/components/trainees/` per FR-046, FR-047 (partial)
- [X] T103 Keep the estimated 1RM change when the range is All, since it runs inside the window, and update the test, in `apps/api/src/lib/calc/progress.ts` per FR-016 (contradicts; T039 says otherwise, spec.md and data-model.md take precedence)
- [X] T104 Make the "Effort · RPE" subtitle follow Daily, Weekly or Monthly instead of always "Weekly average", in `apps/web/src/components/progress/EffortChart.tsx` per FR-010 (partial)
- [X] T105 Show a sensible message when the This week or Inactive filter is empty with no search term (now "No trainees match ‘’."), in `apps/web/src/routes/TraineeList.tsx` per contracts/ui.md (partial)
