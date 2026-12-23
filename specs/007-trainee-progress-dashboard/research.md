# Research: Progress Dashboard, Trainee List and App-Wide Sidenav

Decisions taken while planning feature 007. Each one resolves an unknown in the plan's Technical
Context, or a gap between the spec, the constitution, the code and the design file.

## R1. Where the performed date lives

- **Decision**: Add a nullable `performedAt` timestamp to `ExerciseSet`. The API sets it when a
  set moves from Pending to Completed or Attempted, and keeps it when the set moves between
  Completed and Attempted. It clears it when the set returns to Pending. It is set on both write
  paths: feedback (`writeFeedback`) and owner editing (`saveContent` → `writeTree`). Copies start
  with `null` because their sets are reset to Pending.
- **Rationale**: The spec requires a stored date (FR-006). `writeTree` deletes and recreates set
  rows on every save, keeping their ids, so the stored value must be carried over from the rows
  loaded before the write. It must not come from the client draft: the client never sends it, so
  it cannot be edited (spec assumption).
- **Alternatives considered**:
  - Derive the date from history on every read. Rejected: it scans and diffs every snapshot of
    every program on each dashboard load.
  - Let the client send the date. Rejected: the spec makes it system-set.

## R2. Performed date and history (R-08)

- **Decision**: `performedAt` is not part of the history snapshot. The status change that sets it
  is recorded as today. That history entry's `createdAt` carries the same moment.
- **Rationale**: It is bookkeeping derived from a recorded edit, like `feedbackMeta`. Adding it to
  snapshots would change the hashed content of every future entry for no new information.
- **Alternatives considered**: Add it to snapshots. Rejected for the reason above. It also
  conflicts with R-17's content-only identity once hub publishing exists.

## R3. Backfilling sets performed before this feature

- **Decision**: An idempotent script, `prisma/backfillPerformedAt.ts`, runs at API start-up the
  way `prisma/convertHistory.ts` does today. It handles every Completed or Attempted set whose
  `performedAt` is null. It walks the program's history in sequence order, finds the last entry
  where that set id went from Pending (or absent) to Completed or Attempted, and copies that
  entry's `createdAt`. A set with no such entry keeps `null` and stays out of analytics (spec
  assumption).
- **Rationale**: Snapshots carry set ids (`toSnapshot` spreads the set), so the moment of each
  status change can be found without guessing. History is only read, never changed (R-08).
- **Alternatives considered**: Use the migration time or the program's `updatedAt`. Rejected:
  both put old training in the wrong week.

## R4. Where analytics are calculated

- **Decision**: In the API, on request, as pure functions in
  `apps/api/src/lib/calc/progress.ts`. They take the scoped performed sets and return periods,
  summary and table rows. Estimated 1RM reuses `estimateOneRepMax` (mean of the seven
  `@finegym/fitness-calc` formulas, 1–20 reps).
- **Rationale**: The constitution requires `@finegym/fitness-calc` for every calculation it
  supports, and it is an API dependency. One exercise over one year of daily training is a few
  thousand sets at most, well within the SC-004 budget of 2 s.
- **Alternatives considered**:
  - Calculate in the browser. Rejected: 1RM formulas are kept in the API.
  - Precompute with a worker job. Rejected: there is no worker app yet, results depend on the
    viewer's time zone and window, and R-19 job keys would be needed for no gain.

## R5. "Today", time zone and the fixed date in the visual check

- **Decision**: The browser resolves every relative date: the quick ranges, "today", this week (from
  Monday), the last 14 days, the last 28 days and the current period. It sends explicit `from`/`to` dates (or `today`
  for the trainee list) plus its IANA time zone. The API groups sets into days, Monday weeks and
  months in that time zone. The API never reads its own clock for analytics.
- **Rationale**: The spec assumes the viewer's local time. The visual check must fix the date to
  Dec 20, 2026. With all relative dates resolved in the browser, Playwright's clock
  (`context.clock.setFixedTime`) and `timezoneId` fix the whole screen, with no test-only server
  setting. The dates only choose a window over data the caller may already see, so trusting them
  grants no access.
- **Alternatives considered**:
  - A server clock override for tests. Rejected: it is test-only code in the API (Zero Shadow
    Code).
  - Faking time inside the API container. Rejected: it is fragile and also shifts session expiry.

## R6. Whose sets a dashboard includes (FR-002, FR-003)

- **Decision**:
  - **Own dashboard**: sets of programs the user owns that have no active `TRAINEE` share, plus
    programs where the user holds an active `TRAINEE` share. Deleted programs are excluded.
  - **Coach view of trainee T**: sets of programs the coach owns with an active `TRAINEE` share to
    T. Deleted programs are excluded.
  - FULL and VIEW_COPY shares never contribute.
- **Rationale**: A coached copy is owned by the coach (R-02) but trained by the trainee. Counting
  it on the coach's own dashboard would mix the trainee's lifts into the coach's progress. When
  coaching ends (R-09), the trainee owns the copy and the share is revoked. Its sets then move to
  the trainee's own dashboard and leave the coach's view, which is the R-09 access change.
- **Alternatives considered**: Every program the user can open. Rejected: shared programs are
  someone else's training.

## R7. Who is a coach, and who are their trainees

- **Decision**: A coach is a user who owns at least one non-deleted program with an active
  `TRAINEE` share. Their trainees are the distinct recipients of those shares, including
  logically deleted users (R-13). The "Trainees" link and both coach endpoints use this rule. A
  request for someone who is not one of the caller's trainees returns 404, the same "not found"
  used for programs, so the existence of a user is never revealed.
- **Rationale**: This matches the spec and the design's empty state ("Share a program with
  trainee permissions to start coaching."). The 404 follows the existing `getProgramAccess`
  behaviour.

## R8. Handle and profile picture

- **Decision**: There is no stored handle or picture. The handle is `@` plus the part of the
  email before `@`, as drawn (`coach@example.com` → `@coach`). The profile picture is the drawn
  round avatar with initials taken from the handle: two letters in the session bar ("CO"), one in
  trainee rows ("T"), on the secondary colour.
- **Rationale**: No new stored data or profile editing is in scope. The frames' values are
  exactly this derivation. Two users with the same local part are told apart by the email shown
  beside the handle in every place a handle appears.
- **Alternatives considered**: A handle column with uniqueness rules. Rejected: it needs
  sign-up and profile changes that are not specified (Zero Shadow Code).

## R9. Calculation rules

- **Decision**: Analytics are calculated in kg and m, as stored. Display units are applied in the
  browser through `packages/shared/src/schemas/units.ts` (R-11).
  - **Performed values**: the performed value of each column, falling back to the planned cell's
    stored `value` on a Completed set only (FR-008). A weight bound to `%1RM` is already stored
    as its calculated value by `applyCalculations`, so it needs no extra step. A null cell gives
    no value.
  - **Prescribed RPE**: the planned value of the block's RPE column. RIR is not converted.
  - **Est. 1RM per set**: weight > 0 and 1–20 reps, otherwise none. A period's value is the max.
    The card shows the best period value in the window, the one the chart highlights. Its change
    runs from the first period with data to the last ("+14.4 kg in window").
  - **Volume load**: Σ reps × weight over sets that have both. It is shown in tonnes ("137.6 t") or
    thousand pounds ("k lb") when the display unit is lbs. Changes are percentages ("+12.1%",
    "−3.5%").
  - **Sets completed**: Completed ÷ (Completed + Attempted), as a percentage. The change is in
    points ("+3 pts").
  - **Average RPE**: the mean performed RPE of sets that have both a performed and a prescribed
    RPE. The card shows the difference from their mean prescribed RPE ("+0.2 vs plan 7.4").
  - **Top set**: the set with the heaviest weight, with its reps ("102.5 kg × 5"). Ties go to more
    reps.
  - **Other metrics**: total reps, distance and time are sums. Power is the mean of the sets that
    have it.
  - **Sessions**: distinct local calendar days with at least one performed set of the exercise.
  - **Previous window**: the same number of days ending the day before `from`. With All there is
    none ("—").
  - **Metric options**: offered only when the exercise has a matching column in at least one
    in-scope block. Volume load and top set weight need Weight + Reps, total reps needs Reps, and
    distance, time and power need their own columns.
- **Rationale**: These are the drawn formats. The definitions are the spec's, made precise.

## R10. Charts

- **Decision**: Use shadcn/ui's Chart component, which wraps Recharts. This adds `recharts` to
  `apps/web`. Fixed margins, explicit ticks and custom tick, bar, dot and tooltip renderers make
  the plots match the frames.
- **Rationale**: The constitution sources UI parts from shadcn/ui, and the frames name their plot
  layers "Recharts". Custom renderers give the control the 1 px check needs.
- **Alternatives considered**: Hand-written SVG. Rejected: it duplicates what shadcn/ui ships,
  with no fidelity gain once Recharts is given explicit geometry.

## R11. Sidenav shell

- **Decision**: A single `AppShell` layout route wraps every `RequireAuth` child. From 768 px up
  it is the 216 px sticky rail and a content column. Below 768 px it is the Mobile top bar plus a
  280 px drawer over a scrim. `TopBar` goes away from authenticated screens; sign-in pages keep
  their current brand-only header. The R-13 notice renders at the top of the content column. The
  drawer is a radix `Dialog`, which gives the focus trap, Escape to close and returning focus to
  the menu button. It closes on navigation.
- **Rationale**: One place changes the navigation of every authenticated route (FR-040, FR-044)
  without touching program screen behaviour. 768 px is the breakpoint the app already uses for
  mobile layouts (006).

## R12. Visual check for 007

- **Decision**: Reuse the 006 harness with a feature switch, without a second copy:
  - `run.ts --feature 007` selects the 007 target file, seed, scenes, accepted list and output
    folder (`specs/007-trainee-progress-dashboard/frames`).
  - `extract-targets.ts` is run on dumps of the pages "Trainee Dashboard" (5546) and "Trainees"
    (7614), and of the frames "Sidenav — states" (7506) and "Nav drawer · Mobile" (7465). It
    writes `targets.007.json`.
  - A root script `pnpm visual:007` runs the Compose stack with its own project name and
    database.
  - The 007 suite captures only the 10 frames listed in the spec. The 006 suite is unchanged and
    not run in this feature (FR-054).
- **Seed**: The frames show one exercise (Barbell Bench Press) over Sep 28 – Dec 20, 2026 for
  `@trainee`, plus `@alex` and `@sam`. Seeding goes through the API as in 006. It then sets each
  set's `performedAt` with one SQL update from the visual container. This is test-only and needs
  `DATABASE_URL`, already in the Compose network, because `performedAt` cannot be backdated
  through the API (R1). The seed is built so the drawn numbers come out. Drawn numbers that no
  data set can produce together are listed as accepted differences once the design owner
  approves them.
- **Clock**: Every browser context uses `clock.setFixedTime("2026-12-20T12:00:00")` and
  `timezoneId: "UTC"`.
- **Known drawing gap**: The "Week by week" table in the frames shows 5 rows for a 12-week window,
  but FR-029 lists every period. The check compares the 5 drawn rows by order, and the 7 extra
  rows are an accepted difference (spec clarification, 2026-12-20). Hover states (tooltip on
  "WEEK OF DEC 7") are reached with a pointer hover in `capture.ts`.

## R13. Where the code goes under the constitution's fixed module list

- **Decision**:
  - **Own dashboard**: endpoints in the `programs` module, since performed sets are program
    content.
  - **Trainee list and coach view**: endpoints in the `coaching` module, which today is an empty
    router.
  - **Schemas**: Zod schemas and response types in `packages/shared/src/schemas/progress.ts`,
    re-exported by each module's `schema.ts`.
  - **Pure calculation**: in `apps/api/src/lib/calc/progress.ts`.
  - **Scoping queries**: in `apps/api/src/lib/access/progressScope.ts`, beside `programAccess.ts`.
- **Rationale**: The constitution fixes the module list (`users`, `programs`, `coaching`,
  `shares`, `hub`, `notes`, `history`). A new `progress` module would need an amendment, and
  these homes fit the existing responsibilities.
