---
description: "Task list for Time, Distance and Power Metrics, Display Units, Status Highlighting, Set Notes and Weight Rounding"
---

# Tasks: Time, Distance and Power Metrics, Display Units, Status Highlighting, Set Notes and Weight Rounding

**Input**: `specs/004-metrics-status-notes-rounding/`. Read [plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/api.md](./contracts/api.md), [contracts/display-preferences.md](./contracts/display-preferences.md) and [quickstart.md](./quickstart.md).

**Tests**: included. The constitution requires the domain rules this feature touches (R-04, R-08, R-11, R-18) to be covered by tests, and FR-012 needs proven round trips. Write each story's tests first and see them fail.

**Organization**: grouped by user story, in priority order:

- US1 Metrics (P1)
- US2 Status highlighting (P1)
- US3 Notes (P2)
- US4 Display units (P2)
- US5 Rounding (P3)

`[P]` means a different file with no dependency on an unfinished task. `[US#]` is the user story in spec.md.

## Conventions for every task

- **Code style**: TypeScript strict and ESM. camelCase for functions and variables, PascalCase for types. Functions over classes.
- **Schemas**: Zod schemas and shared helpers live only in `packages/shared/src/schemas` and are exported from `packages/shared/src/index.ts`. An API module's `schema.ts` only re-exports them.
- **Storage units** (research R1): weights in **kg** and distances in **m**, at most 4 decimals. Time in **seconds** in whole hundredths. Power in whole **watts**. Every API request and response uses these units. Only the browser converts, through `packages/shared/src/schemas/units.ts`.
- **Conversions** must call `@finegym/fitness-calc` through the ×100 wrappers in `units.ts`. Never hard-code a factor in TypeScript. The migration SQL constant `0.453592` is the only exception, and `migration.test.ts` checks it against the wrapper.
- **Display preferences** never reach the API. There is no request, header or body field for them.
- **History** is append-only (R-08). Only `appendHistory` in `apps/api/src/modules/history/service.ts` writes it.
- **Generated code**: never edit `prisma/generated` by hand.
- **Error responses**: `{ message, fieldErrors? }`, built with `badRequest`, `forbidden`, `notFound` and `conflict` from `apps/api/src/middleware/errorHandler.ts`.
- **Running tests** (in Compose): `docker compose -f docker/docker-compose.yml run --rm api pnpm -r test`. Add `--build` after code changes.

---

## Phase 1: Setup

- [ ] T001 Add `"@finegym/fitness-calc": "1.0.1"` (the version in `apps/api/package.json`) to `dependencies` in `packages/shared/package.json`, then run `pnpm install` so `pnpm-lock.yaml` updates
- [ ] T002 [P] Add a shadcn `tooltip` component built on the existing `radix-ui` dependency, in the same style as `apps/web/src/components/ui/dialog.tsx`. Export `Tooltip`, `TooltipTrigger`, `TooltipContent` and `TooltipProvider` from `apps/web/src/components/ui/tooltip.tsx`. No new package.

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: metric storage, the `failureReason`/`notes` split, the preference store and default-unit display. Every story needs them.

**Checkpoint goal**: after this phase, every existing program looks exactly as before in its own unit, and all suites pass.

### Tests

- [ ] T003 [P] Create `packages/shared/tests/units.test.ts`. Cover:
  - `toKg(fromKg(x, "lbs"), "lbs")` and the display of `fromKg(toKg(v, "lbs"), "lbs")` rounded to 2 decimals equal `v`, for every `v` from 0 to 1000 in steps of 0.01 (and kg likewise).
  - The same for distance in `"m" | "yd" | "ft" | "in"`, 0 to 10 000 in steps of 0.01.
  - `fromKg(100, "lbs")` displays as `220.46`.
  - `toMeters(400, "yd")` is `365.76`, and `fromMeters(365.76, "ft")` displays as `1200`.
  - `roundToStep(106.5, 2.5)` is `107.5`, `roundToStep(101, 5)` is `100`, and `roundToStep(102.5, 5)` is `105` (ties round up).
  - `displayPreferences.safeParse({ weightUnit: "stone" })` fails, and `parse({})` gives `{ rounding: {} }`.
- [ ] T004 [P] Extend `apps/api/tests/migration.test.ts`. Run migrations up to `0004` in a scratch schema and seed:
  - one IMPERIAL program with a WEIGHT column, a set holding a typed weight `225`, a computed weight, `performed` weight `230`, `notes = 'failed last rep'` and `feedbackMeta` with a `notes` key, plus a `ProgramOneRepMax` of `value 315.5` and `sourceWeight 275`;
  - one METRIC program with the same shape.

  Then run `0005` and assert:
  - the imperial weights equal `toKg(x, "lbs")` from `packages/shared/src/schemas/units.ts` to 4 decimals;
  - metric values are unchanged;
  - `failureReason = 'failed last rep'` and `notes = ''`;
  - the `feedbackMeta` key is now `failureReason`;
  - `ColumnType` accepts `TIME`, `DISTANCE` and `POWER`.
- [ ] T005 [P] Add tests to `packages/shared/tests/structure.test.ts`, with fixtures in `packages/shared/tests/fixtures.ts`:
  - a set parses with defaults `failureReason: ""` and `notes: ""`;
  - 501 characters in either field fails with "Use at most 500 characters.";
  - `feedbackFields` returns keys `status`, `failureReason`, `notes` and `performed.<id>`;
  - `feedbackInput` with only `notes` is valid;
  - a block with 8 columns of distinct types is valid, and a 9th is refused.

### Implementation

- [ ] T006 Create `packages/shared/src/schemas/units.ts` (research R1, R2, R6). It contains:
  - `WEIGHT_UNITS = ["kg", "lbs"]`, `DISTANCE_UNITS = ["m", "yd", "ft", "in"]` and `ROUNDING_STEPS = [1, 1.5, 2, 2.5, 5]`, with Zod enums `weightUnitSchema`, `distanceUnitSchema` and `roundingStep`, and their types.
  - `toKg(value, unit)` and `fromKg(kg, unit)`, using `lbsToKg(x * 100) / 100` and `kgToLbs(x * 100) / 100` from `@finegym/fitness-calc`, with identity for kg, and results rounded to 4 decimals.
  - `toMeters(value, unit)` and `fromMeters(m, unit)`, going through inches (`in`, `ft` × 12, `yd` × 36) with `inchesToCm(in * 100) / 10_000` and `cmToInches(m * 10_000) / 100`, with identity for m.
  - `roundToStep(value, step) = Math.floor(value / step + 0.5 + 1e-9) * step`, fixed to 4 decimals.
  - `defaultUnits(unitSystem)`: `METRIC → { weight: "kg", distance: "m" }`, `IMPERIAL → { weight: "lbs", distance: "yd" }`.
  - `displayPreferences = z.object({ weightUnit: weightUnitSchema.optional(), distanceUnit: distanceUnitSchema.optional(), rounding: z.record(z.uuid(), roundingStep).default({}) })` and its type.

  Export the file from `packages/shared/src/index.ts`, and remove `weightUnit` from `packages/shared/src/schemas/program.ts` in favor of `defaultUnits`, updating its imports.
- [ ] T007 Update `prisma/schema.prisma` per [data-model.md](./data-model.md):
  - `enum ColumnType` gains `TIME`, `DISTANCE` and `POWER`.
  - `ExerciseSet`: rename `notes` to `failureReason String @default("")` and add `notes String @default("")`.
  - `ProgramOneRepMax.value` becomes `Decimal @db.Decimal(12, 4)` and `sourceWeight` becomes `Decimal? @db.Decimal(12, 4)`.
  - Add a `///` comment on `Program.unitSystem`: "Default display unit only; stored values are metric (004 research R4)."
- [ ] T008 Write `prisma/migrations/0005_metrics_notes/migration.sql` (research R4). Generate the DDL with `prisma migrate diff`, then edit it so that:
  - it uses `ALTER TYPE "ColumnType" ADD VALUE` for the 3 values;
  - it uses `ALTER TABLE "ExerciseSet" RENAME COLUMN "notes" TO "failureReason"` and then `ADD COLUMN "notes" TEXT NOT NULL DEFAULT ''`, never drop and add;
  - it widens both 1RM columns.

  For programs with `"unitSystem" = 'IMPERIAL'`, update:
  - each set's `values -> <weightColumnId> -> 'value'` (when numeric);
  - `performed -> <weightColumnId>`;
  - `ProgramOneRepMax.value` and `sourceWeight`.

  Each converted value is `round(x * 0.453592, 4)`, joining `ExerciseSet → BlockExercise → Block → Column (type = 'WEIGHT')`. Finally, rename the `feedbackMeta` key `notes` to `failureReason` with `jsonb` operators.
- [ ] T009 Update `packages/shared/src/schemas/share.ts` and `packages/shared/src/schemas/content.ts`:
  - `setSchema`: `failureReason: setNotes.optional()` and `notes: setNotes.optional()`. The existing `setNotes = z.string().max(500, "Use at most 500 characters.")` is used for both.
  - `feedbackInput`: `{ version, status?, failureReason?, notes?, performed? }`, refined with "Change at least one field." when none of the four is present.
  - `feedbackFields`: adds `failureReason: set.failureReason ?? ""` next to `notes`.
  - `blockSchema.columns` becomes `.max(8)`.
  - The doc comment on `feedbackChanges` lists `failureReason`.
- [ ] T010 [P] Update `packages/shared/src/schemas/calc.ts`: remove `unitSystem` from `calcPreviewInput`, and document `weight` and `oneRepMaxes[].value` as kg.
- [ ] T011 [P] Update `apps/api/src/lib/calc`:
  - `units.ts` re-exports `toKg`, `fromKg`, `toMeters` and `fromMeters` from `@pwr-bldr/shared`, and stays the API's only conversion entry point.
  - `workingWeight.ts` returns `oneRepMax * percentage / 100` rounded to 4 decimals instead of `round1`.
  - `computeRow.ts` updates its comment to "Weight and 1RM are both kg (004 research R3)" and keeps `round1` for the percentage only.
  - `oneRepMax.ts` rounds the mean to 4 decimals.
  - Add a `round4` helper to `round.ts`.
- [ ] T012 Update `apps/api/src/modules/programs/service.ts`:
  - `loadContent`, `toSnapshot` and `writeTree` read and write `failureReason` and `notes` on sets.
  - The merge and feedback bookkeeping treat `failureReason` and `notes` as separate fields.
  - Rename `NOTES_ONLY_ATTEMPTED` to `FAILURE_REASON_ONLY_ATTEMPTED`, with the message "A failure reason is only for attempted sets.", applied to `failureReason` on the feedback route. `notes` is accepted with any status.
  - Copies and coached copies reset `failureReason` and `notes` to `""`.
  - In `saveContent`, replace the 1RM rounding `Math.round(orm.value * 10) / 10` with `round4`.
  - `previewCalculations` no longer reads `unitSystem`.

  Keep the "unit system of a program cannot be changed" check.
- [ ] T013 Update the existing API tests so the suite passes again:
  - `apps/api/tests/calc.test.ts` and `apps/api/tests/oneRepMax.test.ts`: kg inputs, unrounded weights (for example 75% of 142 is `106.5`, 80% of 102.0582 is `81.6466`), 4-decimal 1RM.
  - `apps/api/tests/feedback.test.ts` and `apps/api/tests/save.test.ts`: rename `notes` to `failureReason` in existing cases.
  - `apps/api/tests/convertHistory.test.ts`: one conversion entry per program after `0005`, and `0` on the second run.
  - `apps/api/tests/tables.test.ts`: the new columns.
- [ ] T014 [P] Create `apps/web/src/lib/displayPreferences.ts` (research R6, [contracts/display-preferences.md](./contracts/display-preferences.md)). It contains:
  - `preferencesKey(userId) = "pwr-bldr:display:" + userId`.
  - `readPreferences(userId)`, which parses with `displayPreferences`. It falls back to `{ rounding: {} }` when the value is missing, the JSON is invalid or the schema fails, and never throws.
  - `writePreferences(userId, prefs)`, which catches storage errors and keeps the value in an in-memory map for the visit.
  - A `useSyncExternalStore` store that notifies on writes and on the window `storage` event for that key.
  - `useDisplayPreferences()`, which takes the user id from `useMe()` in `apps/web/src/api/auth.ts`. It returns `{ prefs, setWeightUnit, setDistanceUnit, setRounding(blockId, step | null) }`, where `null` deletes the block entry.
  - `useUnits(program)`, which returns `{ weight: prefs.weightUnit ?? defaultUnits(program.unitSystem).weight, distance: prefs.distanceUnit ?? defaultUnits(program.unitSystem).distance }`.
- [ ] T015 [P] Create `apps/web/src/lib/weightDisplay.ts` with pure functions:
  - `formatWeight(kg, unit, computed)`: converts with `fromKg`, then rounds to 1 decimal when `computed` and to at most 2 decimals otherwise, dropping trailing zeros (research R3).
  - `parseWeight(text, unit)`: returns `{ kg } | { error }`. It accepts at most 2 decimals and returns "Weight cannot be negative." for negatives.
- [ ] T016 Rename the web feedback field in:
  - `apps/web/src/lib/draftReducer.ts`: `noFeedback` becomes `{ status: "PENDING", failureReason: "", notes: "", performed: {} }`, and `setFeedback` applies `change.failureReason` and `change.notes` separately.
  - `apps/web/src/lib/feedback.ts`: uses the new `feedbackFields` keys.
  - `apps/web/src/components/SetStatusCell.tsx`: the Attempted text area reads and writes `failureReason`, keeping its current label for now.
  - `apps/web/src/api/programs.ts`: the types.
- [ ] T017 Show weights in the program's default unit everywhere, through `useUnits(program).weight` and `formatWeight` and `parseWeight`:
  - `apps/web/src/components/SetTable.tsx`: `ValueCell` and `PerformedValue` for WEIGHT columns. Inputs keep local text and convert on blur or Enter, as `PerformedValue` already does.
  - `apps/web/src/components/columnLabel.ts`: takes the unit instead of `UnitSystem`.
  - `apps/web/src/components/OneRepMaxPanel.tsx`: 1RM value and rep-max weight entered in the unit and sent to `/calc/one-rep-max` in kg. The result is shown with `formatWeight(…, true)`.
  - `apps/web/src/routes/ProgramDetail.tsx`: the "Weights in …" text uses the unit.
  - `apps/web/src/api/useCalcPreview.ts`: drops `unitSystem` from the request.

  Thread `program` or the units through `DayCard.tsx`, `BlockCard.tsx`, `ExerciseCard.tsx` and `BlockColumns.tsx` in place of `unitSystem`.
- [ ] T018 Update the web tests so the suite passes again:
  - `apps/web/tests/helpers.tsx`: fixtures in kg; sets with `failureReason` and `notes`; a `localStorage.clear()` in `apps/web/tests/setup.ts` before each test.
  - `apps/web/tests/calculations.test.tsx`, `apps/web/tests/setStatus.test.tsx` and `apps/web/tests/blockTable.test.tsx`: an imperial fixture stored as `102.0582` kg shows `225` lbs; a computed `81.6466` kg shows `180` lbs.

**Checkpoint**: all suites pass. An imperial program shows the same lbs values as before (FR-011, US4-7), and the old Attempted notes show under the Attempted text area.

---

## Phase 3: User Story 1 - Time, distance and power columns (Priority: P1) 🎯 MVP

**Goal**: Time, Distance and Power column types, with entry, validation, display and performed values.

**Independent Test**: quickstart scenarios 2–5. The unit switch in scenario 5 needs US4's selector; until then, verify with the default unit.

### Tests

- [ ] T019 [P] [US1] Add `packages/shared/tests/time.test.ts`.
  - `parseTime`: `"7:30"` is `450`, `"0:10.5"` is `10.5`, `"90"` is `90`, `"10.5"` is `10.5`, and `"999:59.99"` is valid.
  - `parseTime` refuses `"7:75"`, `"0:10.555"`, `"-1"`, `"abc"` and `"1000:00"`.
  - `formatTime`: `450` is `"7:30"`, `10.5` is `"0:10.50"`, `65` is `"1:05"` and `0` is `"0:00"`.
- [ ] T020 [P] [US1] Add cases to `packages/shared/tests/table.test.ts` for `cellError`:
  - TIME: `-1`, `60000` and `10.555` are refused with "Enter a time from 0:00 to 999:59.99."; `59999.99` is valid.
  - DISTANCE: `-0.01` is refused with "Distance cannot be negative.".
  - POWER: `2.5` and `-1` are refused with "Enter a whole number of watts, 0 or more.".
  - `performedError` applies the same rules.
- [ ] T021 [P] [US1] Add a case to `apps/api/tests/save.test.ts`:
  - a block with TIME, DISTANCE and POWER columns and values `450`, `365.76` and `250` saves and round-trips through `GET` and the history snapshot;
  - a second TIME column gives 400 on `…columns.N.type`;
  - an invalid TIME gives 400 on `…sets.N.values.<id>`.
- [ ] T022 [P] [US1] Add `apps/web/tests/metrics.test.tsx`:
  - in editing mode, the column dialog offers Time, Distance and Power;
  - typing `0:10.5` shows `0:10.50` after blur, and `7:75` shows the error;
  - Power `250` shows `250 W` in viewing mode;
  - with distance unit `yd`, typing `400` stores `365.76` in the draft;
  - a feedbackable Time column accepts a performed `7:30`.

### Implementation

- [ ] T023 [US1] Update `packages/shared/src/schemas/cell.ts`:
  - `COLUMN_TYPES` gains `"TIME"`, `"DISTANCE"` and `"POWER"`.
  - `cellError` cases:
    - TIME: `value >= 0 && value <= 59999.99 && Number.isInteger(Math.round(value * 100)) && Math.abs(value * 100 - Math.round(value * 100)) < 1e-6`, else "Enter a time from 0:00 to 999:59.99.".
    - DISTANCE: `value >= 0 && value <= 100_000`, else "Distance cannot be negative.".
    - POWER: `isWhole(value, 0)`, else "Enter a whole number of watts, 0 or more.".
  - Add `parseTime(text): number | null` (FR-002). It accepts `m:ss`, `m:ss.t`, `m:ss.tt` with minutes 0–999 and seconds 0–59, or plain seconds with at most 2 decimals. It returns `null` when invalid.
  - Add `formatTime(seconds): string`: `m:ss`, with two-digit seconds, plus `.tt` only when there is a fraction.
- [ ] T024 [P] [US1] Create `apps/web/src/lib/metricFormat.ts`:
  - `formatDistance(m, unit)`: `fromMeters`, at most 2 decimals, trailing zeros dropped.
  - `parseDistance(text, unit)`: returns `{ m } | { error }`. At most 2 decimals, and "Distance cannot be negative." for negatives.
  - `formatPower(w)`: `"250 W"`.
  - It re-exports `parseTime` and `formatTime`.
- [ ] T025 [P] [US1] Update `apps/web/src/components/ColumnDialog.tsx`: `COLUMN_TYPE_NAMES` gains `TIME: "Time"`, `DISTANCE: "Distance"` and `POWER: "Power"`. Also update `apps/web/src/components/columnLabel.ts` so headers read `"{name} ({unit})"` for WEIGHT and DISTANCE, `"{name} (m:ss)"` for TIME and `"{name} (W)"` for POWER.
- [ ] T026 [US1] Update `ValueCell` and `PerformedValue` in `apps/web/src/components/SetTable.tsx`.
  - TIME, DISTANCE and POWER use a text `Input`, with `inputMode="decimal"` (`"numeric"` for POWER), local text, and parse on blur or Enter with the T023 and T024 functions. Errors show below the input.
  - The draft stores seconds, meters or watts.
  - Viewing mode shows `formatTime`, `formatDistance` and `formatPower`. Performed values show "Done: …" in the same formats.
  - DISTANCE uses `useUnits(program).distance`.

**Checkpoint**: US1 is fully functional with the default units.

---

## Phase 4: User Story 2 - Status highlighting (Priority: P1)

**Goal**: Completed and Attempted rows tinted at 8%, status text in a readable theme color, Pending unchanged.

**Independent Test**: quickstart scenario 8, in light and dark themes.

### Tests

- [ ] T027 [P] [US2] Add `apps/web/tests/statusHighlight.test.tsx`. Check that:
  - a Completed set's row has class `bg-success/8` and its status select `text-success-text`;
  - an Attempted set has `bg-info/8` and `text-info-text`;
  - a Pending set has none of these;
  - changing the select from Pending to Completed applies the classes at once, without a save (mock the feedback call);
  - read-only status labels get the same text class.

### Implementation

- [ ] T028 [P] [US2] Update `apps/web/src/index.css` (research R10).
  - In `:root`: `--success: #2EA043; --info: #0969DA; --success-text: #1A7F37; --info-text: #0969DA;`.
  - In `.dark`: `--success: #2EA043; --info: #0969DA; --success-text: #2EA043; --info-text: #4493F8;`.
  - In `@theme inline`: `--color-success`, `--color-info`, `--color-success-text` and `--color-info-text`.
- [ ] T029 [US2] Update `apps/web/src/components/SetTable.tsx`: the set `TableRow` adds `bg-success/8` for `COMPLETED`, `bg-info/8` for `ATTEMPTED`, and nothing for `PENDING`, next to its existing classes. Use a `STATUS_ROW_CLASS` map exported from `SetStatusCell.tsx`.
- [ ] T030 [US2] Update `apps/web/src/components/SetStatusCell.tsx`: export `STATUS_ROW_CLASS` and `STATUS_TEXT_CLASS` (`COMPLETED → "text-success-text"`, `ATTEMPTED → "text-info-text"`, `PENDING → ""`), and apply the text class to the `NativeSelect` and to the read-only status `<span>`.

**Checkpoint**: US2 works on its own (FR-013 to FR-018).

---

## Phase 5: User Story 3 - Coach Notes and set notes (Priority: P2)

**Goal**: "Coach Notes" label, an always-visible set Notes column, and the Attempted text renamed to an optional Failure reason.

**Independent Test**: quickstart scenarios 9–11.

### Tests

- [ ] T031 [P] [US3] Extend `apps/api/tests/feedback.test.ts`:
  - TRAINEE `PATCH …/feedback` with `{ notes }` on a PENDING or COMPLETED set → 200, saved and recorded in history;
  - OWNER (coach) can change the same note → 200;
  - VIEW_COPY → 403;
  - `{ failureReason }` on a non-ATTEMPTED set → 400 on `failureReason` with "A failure reason is only for attempted sets.";
  - `{ status: "ATTEMPTED" }` alone → 200, with no failure reason required;
  - `notes` of 501 characters → 400;
  - concurrent coach and trainee `notes` changes at the same `version` → two history entries, coach first, trainee value final (R-18).
- [ ] T032 [P] [US3] Extend `apps/api/tests/save.test.ts`: a draft save that lists `"<setId>:notes"` in `feedbackChanges` saves the coach's note, and a note the trainee wrote after the draft's `version`, without being listed, is kept (FR-029a).
- [ ] T033 [P] [US3] Add `apps/web/tests/setNotes.test.tsx`:
  - the block section heading reads "Coach Notes" in viewing and editing mode;
  - every set row has a Notes cell whatever its status;
  - a trainee types a note and blurs, and the feedback request is sent with `notes`;
  - 501 characters shows "Use at most 500 characters." and nothing is sent;
  - VIEW_COPY sees the note read-only;
  - an Attempted set shows a text area labeled "Failure reason", which is hidden for other statuses and keeps its text when the status returns to Attempted.

### Implementation

- [ ] T034 [P] [US3] Update `apps/web/src/components/BlockCard.tsx`: both "Notes" labels (the editing textarea label and the viewing heading) become "Coach Notes". Behavior is unchanged (FR-019).
- [ ] T035 [P] [US3] Update `apps/web/src/components/SetStatusCell.tsx`. The Attempted text area:
  - has `aria-label` `` `Failure reason, ${of}` `` and a visible label "Failure reason";
  - has the placeholder "Why wasn't the set completed?";
  - stays optional and keeps the 500-character counter;
  - in read-only mode shows "Failure reason: {text}" only when non-empty (FR-023).
- [ ] T036 [P] [US3] Create `apps/web/src/components/SetNotesCell.tsx`.
  - Props `{ set, of, readOnly, onChange(change: FeedbackChange) }`.
  - A `Textarea` with `aria-label` `` `Notes, ${of}` ``, local text, and save on blur when changed and at most 500 characters. Over the limit it shows "Use at most 500 characters." and does not save.
  - Read-only: plain text, or "—" when empty (FR-020 to FR-022, FR-025).
- [ ] T037 [US3] Update `apps/web/src/components/SetTable.tsx` to add a fixed "Notes" header and a `SetNotesCell` after the block's columns and before the set actions. `onChange` uses the same `feedbackFor(set, s)` route as status: the draft in editing mode, at once in viewing mode. It is read-only when `feedbackFor` returns undefined. The cell cannot be removed, renamed or moved.

**Checkpoint**: US3 works on its own. The API part already landed in T012.

---

## Phase 6: User Story 4 - Display units (Priority: P2)

**Goal**: weight and distance unit selectors for every user, remembered on the device across all programs, never changing a program.

**Independent Test**: quickstart scenarios 5–7 and 16.

### Tests

- [ ] T038 [P] [US4] Add `apps/web/tests/displayUnits.test.tsx`.
  - Choosing `lbs` on a metric program with `100` kg shows `220.46`, and the local storage key `pwr-bldr:display:<userId>` holds `{"weightUnit":"lbs","rounding":{}}`.
  - After re-rendering another program, weights are still in lbs.
  - Choosing `ft` shows `1200` for `365.76` m.
  - No API request is made by any of these changes (assert on the fetch mock).
  - A VIEW_COPY user sees and uses the selectors.
  - A key holding `{"weightUnit":"stone"}` renders defaults without an error.
  - A `storage` event from another tab updates the display.
  - Typing `225` with `lbs` shown puts `102.0582` kg in the draft.

### Implementation

- [ ] T039 [P] [US4] Create `apps/web/src/components/UnitSelectors.tsx`: two labeled `NativeSelect`s, "Weight" (`kg`, `lbs`) and "Distance" (`m`, `yd`, `ft`, `in`). Their values come from `useUnits(program)`, and they write through `setWeightUnit` and `setDistanceUnit` from `useDisplayPreferences()`. They are enabled for every role and in both modes.
- [ ] T040 [US4] Update `apps/web/src/routes/ProgramDetail.tsx`: replace the "Weights in …" text with `<UnitSelectors program={program} />` in the program toolbar, visible in viewing and editing mode. Selecting does not touch the draft, `editVersion` or the unsaved-changes guard.
- [ ] T041 [P] [US4] Update `apps/web/src/components/OneRepMaxPanel.tsx`: show the current weight unit next to its fields, and link a weight selector to the same preference (FR-007). Values re-render when the unit changes.

**Checkpoint**: US4 works on its own (FR-006 to FR-012), and US1's distance switching can now be verified.

---

## Phase 7: User Story 5 - Weight rounding (Priority: P3)

**Goal**: a per-user, per-block rounding of None, 1, 1.5, 2, 2.5 or 5, applied to the weights that user sees and types, with markers, a block label and RPE from the rounded weight.

**Independent Test**: quickstart scenarios 12–15.

### Tests

- [ ] T042 [P] [US5] Add cases to `apps/web/tests/weightDisplay.test.ts` for `displayWeight`:
  - 106.5 kg computed with step 2.5 in kg gives `{ text: "107.5", exact: "106.5", rounded: true }`;
  - in lbs with step 5 it gives `{ text: "235", exact: "234.8", rounded: true }`;
  - 105 kg with step 2.5 gives `rounded: false`;
  - with no step it gives 1 decimal for computed values and 2 for typed ones;
  - `parseWeight` under step 5 gives `101 → 100` kg and `102.5 → 105` kg.
- [ ] T043 [P] [US5] Add `apps/web/tests/rounding.test.tsx`.
  - The block header offers "Weight rounding" with None, 1, 1.5, 2, 2.5 and 5, only for blocks with a WEIGHT column, to every role and in both modes.
  - Choosing 2.5 shows the label "Rounded to 2.5 kg" and a `≈` marker whose tooltip and accessible name read "Rounded from 106.5 kg".
  - In editing mode, a weight derived from a percentage and a 1RM is read-only.
  - In a block without %1RM, typing `101` with step 5 puts `100` in the draft.
  - The preference is stored under `rounding[blockId]` and survives a re-render.
  - None removes it and restores the stored values.
  - A duplicated block starts at None.
  - Another user's local storage is unaffected.
  - Choosing a step sends no API request except `/calc/preview` for computed RPE.
  - The computed RPE shown comes from that preview response.

### Implementation

- [ ] T044 [US5] Extend `apps/web/src/lib/weightDisplay.ts` (research R7).
  - `displayWeight(kg, unit, computed, step?)` returns `{ text, exact, rounded }`. With a step it is `roundToStep(fromKg(kg, unit), step)`, formatted with at most 2 decimals. `exact` is `formatWeight(kg, unit, computed)`, and `rounded` is `text !== exact`.
  - `parseWeight(text, unit, step?)` rounds with `roundToStep` in `unit` before converting with `toKg`.
- [ ] T045 [P] [US5] Create `apps/web/src/components/RoundingSelect.tsx`.
  - A `NativeSelect` labeled "Weight rounding" with options None and the values of `ROUNDING_STEPS`. Its value comes from `prefs.rounding[blockId]`, and it writes `setRounding(blockId, step | null)`.
  - Next to it, when a step is set, a label `Rounded to {step} {unit}` (FR-030a).
- [ ] T046 [US5] Update `apps/web/src/components/BlockCard.tsx`: render `<RoundingSelect blockId={block.id} />` in the block header when the block has a WEIGHT column, in viewing and editing mode, for every role. Pass the block's step down through `ExerciseCard.tsx` to `SetTable.tsx`.
- [ ] T047 [US5] Update `ValueCell` for WEIGHT in `apps/web/src/components/SetTable.tsx`.
  - Display uses `displayWeight(…, step)`. When `rounded` is true, it adds a `≈` marker, wrapped in a `Tooltip` from `apps/web/src/components/ui/tooltip.tsx`, with `aria-label` and content "Rounded from {exact} {unit}", reachable by hover and keyboard focus.
  - In editing mode, when a step is set and `linkAnchor(block, set) === "percentage"` and the cell is not `missingOneRepMax`, the input is read-only, shows the rounded text and keeps the "auto" hint (FR-028).
  - Otherwise, commit uses `parseWeight(text, unit, step)`, so the draft stores the rounded kg (FR-029).
  - Performed weights never use the step (FR-032).
- [ ] T048 [US5] Create `apps/web/src/api/useRoundedRpe.ts` (research R8). For every set in a block with a step and a computed RPE cell whose rounded weight differs from the stored one, it builds a `calcPreviewInput` row: `anchor: "none"`, `weight: toKg(rounded, unit)`, `reps`, `rpeMode: "computed"`. It posts one request to `/calc/preview`, debounced 300 ms like `useCalcPreview`, and returns `Map<calcKey, rpe>`. It is never dispatched into the draft.
- [ ] T049 [US5] Use `useRoundedRpe` in `apps/web/src/routes/ProgramDetail.tsx`, providing the map through the existing context that `SetTable` reads (or a new `RoundedRpeContext` in `apps/web/src/lib/`). In `apps/web/src/components/SetTable.tsx`, a computed RPE cell shows the map's value when present (FR-032).

**Checkpoint**: all five stories work on their own.

---

## Phase 8: Polish & Cross-Cutting Concerns

- [ ] T050 [P] Run `pnpm -r typecheck` and fix every error, then search the repo for leftover `unitSystem` reads used as a value unit and for `weightUnit(` calls. Remaining uses must only pick defaults through `defaultUnits`.
- [ ] T051 [P] Check accessibility in `apps/web/src/components/SetTable.tsx`, `SetNotesCell.tsx` and `RoundingSelect.tsx`: every new input has an accessible name that includes the exercise and set, the tooltip opens on focus, and status colors are never the only signal (the select text stays).
- [ ] T052 Run every scenario in [quickstart.md](./quickstart.md) against `docker compose -f docker/docker-compose.yml up --build`, and confirm SC-001 to SC-008. Record any deviation in this file under a "Validation notes" heading.
- [ ] T053 Add a note to `TODO.md` that the constitution's Technology Stack and Folder responsibilities should mention `@finegym/fitness-calc` in `packages/shared` and `schemas/units.ts` (plan Complexity Tracking). Do not edit `.specify/memory/constitution.md` in this feature.

---

## Dependencies & Execution Order

```text
Setup → Foundational ─┬─→ US1 (P1) ──┐
                      ├─→ US2 (P1)   │
                      ├─→ US3 (P2)   ├─→ Polish
                      ├─→ US4 (P2) ──┤   (US1 distance switching verified after US4)
                      └─→ US5 (P3) ──┘   (US5 needs T002 tooltip; uses US4 selectors only for lbs scenarios)
```

- **Foundational** blocks everything.
  - T006 needs T001.
  - T008 follows T007.
  - T012 needs T007 and T009.
  - T011 needs T006.
  - T013 follows T011 and T012.
  - T014, T015 and T016 need T006 and T009.
  - T017 needs T014 and T015.
  - T018 follows T016 and T017.
- **US1** needs only Foundational. T023 comes before T024–T026.
- **US2** needs only Foundational. It is the smallest slice and could ship right after Phase 2.
- **US3** needs only Foundational. Its API side lands in T012.
- **US4** needs only Foundational (the store in T014). T039 comes before T040.
- **US5** needs Foundational and T002. T044 comes before T047. T045 comes before T046. T048 comes before T049.
- **Same-file sequences**:
  - `SetTable.tsx`: T017 → T026 → T029 → T037 → T047 → T049
  - `SetStatusCell.tsx`: T016 → T030 → T035
  - `BlockCard.tsx`: T017 → T034 → T046
  - `ProgramDetail.tsx`: T017 → T040 → T049
  - `weightDisplay.ts`: T015 → T044
  - `save.test.ts`: T013 → T021 → T032
  - `feedback.test.ts`: T013 → T031
  - `OneRepMaxPanel.tsx`: T017 → T041
  - `columnLabel.ts`: T017 → T025

## Parallel Examples

- **Setup**: T001 and T002 together.
- **Foundational**:
  - tests T003, T004 and T005 together;
  - then T010 and T011 alongside T007 and T008;
  - T014 and T015 together after T006.
- **US1**: tests T019–T022 together, then T024 and T025 together after T023.
- **US2**: T027 and T028 together.
- **US3**: tests T031–T033 together, then T034, T035 and T036 together.
- **US4**: T038 and T039 together, with T041 alongside T040.
- **US5**: T042 and T043 together, with T045 alongside T044.
- **Across stories**: once Phase 2 is done, US1, US2, US3 and US4 can proceed in parallel, apart from the shared `SetTable.tsx` order above.

## Implementation Strategy

1. **MVP**: Phases 1–3. Metric storage and conversion land in Phase 2, then Time, Distance and Power. Stop and validate quickstart scenarios 1–4 (scenario 1 checks the migration).
2. Add US2 (status highlighting), which is quick and independent.
3. Add US3 (notes), then US4 (unit selectors). Validate quickstart 5–11 and 16.
4. Add US5 (rounding). Validate quickstart 12–15.
5. Finish with Phase 8.

Migration `0005` ships whole in Phase 2, so every later phase works on metric data and the `failureReason`/`notes` split.
