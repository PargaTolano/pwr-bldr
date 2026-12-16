---
description: "Task list for Set Tables, Drag Sorting and Custom Exercises"
---

# Tasks: Set Tables, Drag Sorting and Custom Exercises

**Input**: `specs/002-sets-sorting-custom-exercises/` ([plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/api.md](./contracts/api.md), [quickstart.md](./quickstart.md))

**Tests**: Included. The constitution requires testable domain rules to be covered by tests, and quickstart.md lists the checks that must pass. Write each story's tests first and see them fail.

**Organization**: Grouped by user story. `[P]` = different files, no dependency on an unfinished task. `[US#]` = user story from spec.md.

## Conventions for every task

- TypeScript strict, ESM, camelCase functions and variables, PascalCase types; functions over classes.
- API modules contain exactly `routes.ts`, `service.ts`, `schema.ts`; `schema.ts` only re-exports from `@pwr-bldr/shared`. Do not add an `exercises` module: exercise routes stay in `apps/api/src/modules/programs`.
- Zod schemas live only in `packages/shared/src/schemas` and are used by both API and web forms.
- Error body is `{ message: string, fieldErrors?: Record<string, string[]> }`; no stack traces or database text reach the client.
- Program queries are scoped by `ownerId` and `deletedAt: null`; catalog queries by `createdById IS NULL OR createdById = userId`.
- History entries are append-only (R-08). Never update or delete one.
- Naming: a block's `rows` become `exercises`, each with `sets`. The set model is `ExerciseSet`.
- Never edit `prisma/generated` by hand.
- Tests run in Compose: `docker compose -f docker/docker-compose.yml run --rm api pnpm -r test` (rebuild with `--build` after code changes).

---

## Phase 1: Setup

- [X] T001 [P] Add `multer@^2` to dependencies and `@types/multer` to devDependencies in `apps/api/package.json`, and update `pnpm-lock.yaml`
- [X] T002 [P] Add `@dnd-kit/core`, `@dnd-kit/sortable` and `@dnd-kit/utilities` to `apps/web/package.json`, and update `pnpm-lock.yaml` (run after or together with T001: both write the lockfile, so do not run them concurrently)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: New data shape and catalog key. The workspace does not typecheck again until Phase 3 is done.

- [X] T003 Update `prisma/schema.prisma` per data-model.md: replace model `Row` with `BlockExercise` (`id` uuid, `blockId` → Block with cascade, `position` int, `exerciseId` uuid → Exercise, `@@unique([blockId, exerciseId])`) and add `ExerciseSet` (`id` uuid, `blockExerciseId` → BlockExercise with cascade, `position` int, `values` Json, `@@index([blockExerciseId])`); enum `ColumnType` = `REPS | WEIGHT | PERCENTAGE | RPE | RIR`; `Exercise.id` becomes `String @id @default(uuid()) @db.Uuid`, add `slug String` (`@@index([slug])`, not unique), `createdById String? @db.Uuid` → User, `createdAt DateTime @default(now())`; `ProgramOneRepMax.exerciseId` becomes uuid
- [X] T004 Write `prisma/migrations/0002_sets_custom_exercises/migration.sql` by hand so no data is lost: (1) add a new uuid id to `Exercise`, copy the old string id to `slug`, repoint `Row.exerciseId` and `ProgramOneRepMax.exerciseId`, make the uuid the primary key, add `createdById` and `createdAt`; create partial unique index `ON "Exercise"(slug) WHERE "createdById" IS NULL`; (2) `RAISE EXCEPTION` naming the row ids if any value in a `SETS` column is over 100; (3) each `Row` becomes a `BlockExercise` with the same id, with N `ExerciseSet` rows (`gen_random_uuid()`, positions 0..N-1), N = its Sets value or 1 if it has none, each set's `values` = the row's values minus the SETS column key; (4) delete `SETS` and `EXERCISE` columns, recreate enum `ColumnType`, drop `Row`. Names of constraints and indexes must match what Prisma expects for T003
- [X] T005 [P] Write `apps/api/tests/migration.test.ts`: in a scratch Postgres schema (`SET search_path TO <scratch>, public`) run `0001_init/migration.sql`, insert a program with a row with Sets 4, a row with no Sets value, computed weight and RPE cells and a 1RM, run the `0002` SQL, and assert 4 identical sets and 1 set, unchanged cells, repointed exercise ids and `slug`; assert a Sets value of 101 makes the migration fail with nothing changed; drop the schema afterwards
- [X] T006 [P] In `packages/shared/src/schemas/exercise.ts` add the vocabularies from free-exercise-db: `force` (static, pull, push), `level` (beginner, intermediate, expert), `mechanic` (isolation, compound), `equipment` (medicine ball, dumbbell, body only, bands, kettlebells, foam roll, cable, machine, barbell, exercise ball, e-z curl bar, other), `category` (powerlifting, strength, stretching, cardio, olympic weightlifting, strongman, plyometrics), `muscle` (abdominals, abductors, adductors, biceps, calves, chest, forearms, glutes, hamstrings, lats, lower back, middle back, neck, quadriceps, shoulders, traps, triceps); add `exerciseSlug(name)`: strip diacritics, replace spaces and `/` with `_`, remove anything outside `[A-Za-z0-9_-]`, return null if no letter or digit is left; change `ExerciseSummary` to `{ id, name, equipment, custom }` and `ExerciseDetail` to also carry `category, level, force, mechanic`
- [X] T007 Update `prisma/seed.ts` to upsert seeded exercises by `slug` among rows with `createdById: null` (find then create or update), and to fail with the exercise name on a value outside the T006 vocabularies
- [X] T008 Update shared fixtures and write tests in `packages/shared/tests/fixtures.ts`, `packages/shared/tests/structure.test.ts` and `packages/shared/tests/table.test.ts` for: no `EXERCISE`/`SETS` types; a block may have 0 columns and at most 5, one per type; an exercise at most once per block; at most 100 exercises per block and 100 sets per exercise; 0 sets allowed; cell ranges and the weight rule checked per set with paths `…blocks.b.exercises.e.sets.s.values.<columnId>`; `exerciseSlug("3/4 Sit-Up") === "3_4_Sit-Up"` and null for `"()"`
- [X] T009 Update `packages/shared/src/schemas/cell.ts` (`COLUMN_TYPES` = REPS, WEIGHT, PERCENTAGE, RPE, RIR) and `packages/shared/src/schemas/content.ts`: `setSchema { id?: uuid, values }`; `blockExerciseSchema { id?: uuid, exerciseId: uuid ("Choose an exercise."), exerciseName?, sets: setSchema[].max(100) }`; `blockSchema { …, columns: max 5, exercises: max 100 }`; `oneRepMaxSchema.exerciseId` uuid; rewrite `blockIssues` and `weightIssues` per set; export types `ExerciseSet` and `BlockExercise` in place of `Row` (also check `packages/shared/src/index.ts`)
- [X] T010 [P] In `packages/shared/src/schemas/calc.ts` make `exerciseId` a uuid and raise `calcPreviewInput.rows` max from 2000 to 10000 (one item per set)
- [X] T011 [P] In `apps/api/src/app.ts` raise the JSON body limit from `2mb` to `5mb`
- [X] T012 [P] Update `apps/api/tests/helpers.ts`: `seedExercises` creates fixed uuid ids with `slug` (export them, for example `SQUAT`, `BENCH`, `PLANK`); `fullBlock` has no exercise or sets columns and an `exercises` array; truncate `"BlockExercise", "ExerciseSet"` instead of `"Row"`

**Checkpoint**: `packages/shared` tests and `migration.test.ts` pass.

---

## Phase 3: User Story 1 - Prescribe each set of an exercise (Priority: P1) 🎯 MVP

**Goal**: Each exercise in a block holds its own table of sets; the owner adds, edits, duplicates and deletes sets.

**Independent Test**: Add an exercise, give it three sets with different values, duplicate one, delete one, Save, reload, and see exactly those sets.

### Tests

- [X] T013 [P] [US1] Update `apps/api/tests/programs.test.ts`, `save.test.ts`, `tables.test.ts`, `calc.test.ts` and `exercises.test.ts` to the new shape and add: sets keep order, ids and values after save and reload; each set computes its own bound weight and RPE; an exercise with 0 sets saves; one history entry per save and the chain verifies
- [X] T014 [P] [US1] Add `apps/api/tests/convertHistory.test.ts`: a program whose latest snapshot has `rows` gets exactly one new entry, `version` +1, unchanged `updatedAt`, chain still valid, old entries untouched; a soft-deleted program is converted too; a second run adds nothing
- [X] T015 [P] [US1] Update `apps/web/tests/helpers.tsx` fixtures to `exercises`/`sets`, rewrite `apps/web/tests/blockTable.test.tsx` and update `calculations.test.tsx`, `exerciseDialog.test.tsx`, `structureEditing.test.tsx`: new exercise has one empty set; add, duplicate (copy directly below, independently editable) and delete renumber sets; adding a column adds it to every set table; view mode has no set controls

### Implementation

- [X] T016 [US1] Update `apps/api/src/lib/calc/applyCalculations.ts` to run `computeRow` for every set of every exercise, using the exercise's 1RM
- [X] T017 [US1] Update `apps/api/src/modules/programs/service.ts`: `loadContent` returns `blocks[].exercises[].sets[]` ordered by position; `toSnapshot` strips `exerciseName`; `assertExercisesExist` uses paths `…exercises.e.exerciseId` and only accepts exercises visible to the user; `writeTree` creates `BlockExercise` and `ExerciseSet` keeping client ids, positions from array order; `previewCalculations` unchanged in shape. Re-export new types in `schema.ts`
- [X] T018 [US1] In the same service add `custom: createdById !== null` to `searchExercises` and `getExercise`, filter both by visibility, return `category, level, force, mechanic`, and take `userId` from `routes.ts`; in `apps/api/src/modules/programs/routes.ts` return 404 for a non-uuid exercise id
- [X] T019 [US1] Add `appendConversionEntries()` to `apps/api/src/modules/programs/service.ts` (all programs, deleted ones included; convert when the latest history snapshot has a block with a `rows` key or a non-uuid 1RM `exerciseId`; append with `appendHistory`, increment `version`, keep `updatedAt`, one transaction per program), call it from new script `prisma/convertHistory.ts`, and run that script in the `api` command of `docker/docker-compose.yml` after `prisma migrate deploy` and the seed
- [X] T020 [US1] Update `apps/web/src/lib/draftReducer.ts`: actions `addExercise` (empty `exerciseId`, one empty set), `setExercise` (keeps sets), `removeExercise`, `addSet`, `duplicateSet` (new id, deep copy of values including computed/manual marks, inserted directly below), `removeSet`, `setCell {exercise, set, columnId, cell}`; `addBlock` creates `columns: []`, `exercises: []`; column change, removal and unbinding apply to every set; `calcKey(block, exercise, set)`; `applyCalc` per set
- [X] T021 [P] [US1] Update `apps/web/src/api/useCalcPreview.ts` to send one preview item per set
- [X] T022 [US1] Create `apps/web/src/components/SetTable.tsx` (columns Set number, one per block column with weight unit in the header, then Duplicate and Delete buttons with aria-labels `Duplicate set N` and `Delete set N`; "Add set"; empty state "No sets yet."; input aria-labels `<column>, <exercise>, set N`; move `ValueCell` here from `ProgramTable.tsx`, keeping auto/manual RPE, "1RM missing" and per-cell errors including the `values.weight` message)
- [X] T023 [US1] Create `apps/web/src/components/ExerciseCard.tsx` (exercise name opens `ExerciseDetailDialog`, Choose/Change opens `ExercisePicker` with the block's other exercises marked taken, Remove, exercise error, `SetTable`)
- [X] T024 [US1] Rework `apps/web/src/components/BlockCard.tsx` to show column headers controls (edit, move, remove, "Add column" disabled at 5) and a list of `ExerciseCard` keyed by exercise id with "Add exercise"; move the column management from `ProgramTable.tsx` into new `apps/web/src/components/BlockColumns.tsx` and delete `ProgramTable.tsx`; move the `Editing` type to `apps/web/src/components/editing.ts`
- [X] T025 [US1] Update `apps/web/src/components/ColumnDialog.tsx` (remove Exercise and Sets types, default `REPS`, value-loss check over all sets) and `apps/web/src/components/OneRepMaxPanel.tsx` (collect exercises from `blocks[].exercises`); check `apps/web/src/lib/validation.ts` paths

**Checkpoint**: `pnpm -r typecheck` and all tests pass; US1 works end to end.

---

## Phase 4: User Story 2 - Reorder by dragging (Priority: P2)

**Goal**: Drag handles reorder weeks, days, blocks, exercises and sets within their parent.

**Independent Test**: Drag one item of each kind, Save, reload, and see the new order.

### Tests

- [X] T026 [P] [US2] Add `apps/web/tests/sorting.test.tsx`: reducer `moveWeek`, `moveDay`, `moveBlock`, `moveExercise`, `moveSet` keep all contents; weekday program Mon/Wed/Fri moving Friday first keeps weekdays Mon/Wed/Fri by position; out-of-range or equal `from`/`to` returns the same state; handles exist in edit mode and none in view mode
- [X] T027 [P] [US2] Add to `apps/api/tests/save.test.ts`: a save with reordered weeks, days, blocks, exercises and sets reloads in that order and adds one history entry

### Implementation

- [X] T028 [US2] Add the five move actions (`from`, `to` within one parent) to `apps/web/src/lib/draftReducer.ts`; `moveDay` reorders day contents and leaves the week's weekday list in place
- [X] T029 [P] [US2] Create `apps/web/src/components/SortableList.tsx` (one `DndContext` + `SortableContext` per sibling list; `PointerSensor` with a small activation distance, `TouchSensor`, `KeyboardSensor` with `sortableKeyboardCoordinates`; `closestCenter`; calls `onMove(from, to)` only when the target differs) and `apps/web/src/components/DragHandle.tsx` (button labelled `Drag <item>`, `touch-none`, the only element with drag listeners)
- [X] T030 [US2] Wrap weeks in `apps/web/src/routes/ProgramDetail.tsx` and days in `apps/web/src/components/WeekView.tsx` with `SortableList`, with handles only when editing; key items by id
- [X] T031 [US2] Wrap blocks in `apps/web/src/components/DayCard.tsx` and exercises in `apps/web/src/components/BlockCard.tsx` with `SortableList`, handles only when editing
- [X] T032 [US2] Make set lines sortable in `apps/web/src/components/SetTable.tsx` (the `DndContext` must wrap the table from outside so no extra DOM lands inside `<tbody>`), handles only when editing

**Checkpoint**: US1 and US2 work; pointer, touch and keyboard checked by hand.

---

## Phase 5: User Story 3 - Add a missing exercise (Priority: P3)

**Goal**: Create a private catalog exercise from the picker and have it selected.

**Independent Test**: Create an exercise from the picker, see it selected, Save, and find it by search; a second user cannot.

### Tests

- [X] T033 [P] [US3] Add `apps/api/tests/createExercise.test.ts`: 201 with `custom: true` and creator from the session; `slug` in dataset format; two with the same name both exist; missing name 400 on `fieldErrors.name`; unknown vocabulary value 400; multipart without `X-Requested-With: pwr-bldr` is 400; no session 401; another user's exercise is absent from search, 404 on detail, and "Unknown exercise." on save
- [X] T034 [P] [US3] Add `apps/web/tests/createExercise.test.tsx`: the picker has "Create exercise"; submitting without a name shows the field error; success selects the new exercise and closes both dialogs; results show equipment, a "Custom" mark and a details button

### Implementation

- [X] T035 [US3] Add `createExerciseInput` to `packages/shared/src/schemas/exercise.ts`: `name` trimmed 1–100 required, refined so `exerciseSlug` is not null; `instructions` up to 30 steps of 1–500 characters; `equipment, category, level, force, mechanic` optional from the vocabularies; `primaryMuscles, secondaryMuscles` from `muscle` without repeats
- [X] T036 [P] [US3] Create `apps/api/src/middleware/upload.ts` (multer memory storage: field `data` plus files `images`, max 5 files of 5 MB; require header `X-Requested-With: pwr-bldr`; map every multer error to 400 with `fieldErrors.images` "Upload up to 5 JPEG, PNG, WebP or GIF images of at most 5 MB each.") and change `apps/api/src/middleware/requireJson.ts` to allow `multipart/form-data` only for `POST /api/exercises` with that header
- [X] T037 [US3] Add `createExercise(userId, input)` to `apps/api/src/modules/programs/service.ts`, re-export the schema in `schema.ts`, and add `POST /exercises` in `routes.ts` (upload middleware, `JSON.parse` of `data` with 400 on bad JSON, Zod parse, 201 with the detail shape)
- [X] T038 [US3] Let `apps/web/src/api/client.ts` send a `FormData` body (no `Content-Type` header, add `X-Requested-With: pwr-bldr`) and add `useCreateExercise` to `apps/web/src/api/exercises.ts`, invalidating the `["exercises"]` queries
- [X] T039 [US3] Create `apps/web/src/components/CreateExerciseDialog.tsx` (react-hook-form + `createExerciseInput`; every field, one instruction step per line, selects for single values, checkboxes for muscles; on 401 open `ReauthDialog` and keep the typed values)
- [X] T040 [US3] Update `apps/web/src/components/ExercisePicker.tsx`: "Create exercise" button that opens the dialog, then `onPick` with the new id and name and close; each result shows equipment, "Custom" and a details button opening `ExerciseDetailDialog`

**Checkpoint**: Custom exercises work without images.

---

## Phase 6: User Story 4 - Images for custom exercises (Priority: P4)

**Goal**: Upload images when creating an exercise; they show in its details and survive restarts.

**Independent Test**: Create with two images, open details, rebuild and restart, and still see both.

### Tests

- [X] T041 [P] [US4] Set `UPLOADS_DIR` to a temporary folder in `apps/api/vitest.config.ts` and add `apps/api/tests/uploads.test.ts`: two valid images are stored in order and served to the creator with `nosniff`; 404 for another user and for an unlisted file name, 401 without session; a text file named `.jpg`, a file over 5 MB and a sixth file are 400 and leave no row and no file; a failed database insert removes the files
- [X] T042 [P] [US4] Add to `apps/web/tests/createExercise.test.tsx`: chosen images are listed and removable; a wrong type or a file over 5 MB shows the accepted types and size and keeps the other fields

### Implementation

- [X] T043 [P] [US4] Create `apps/api/src/lib/uploads/images.ts`: detect JPEG, PNG, WebP, GIF from leading bytes (ignore client name and MIME type); `saveExerciseImages(exerciseId, buffers)` writes `<uuid>.<ext>` into a temporary folder under `UPLOADS_DIR` (default `/uploads`) and renames it to `exercises/<exerciseId>/`; `removeExerciseImages(exerciseId)`
- [X] T044 [US4] In `apps/api/src/modules/programs/service.ts` and `routes.ts`: validate every image before writing, choose the exercise uuid up front, write files, insert the row with `images` = file names, remove the files if the insert fails; image URLs are `/api/uploads/exercises/<id>/<file>` for custom and `/api/exercise-images/...` for seeded; add `GET /uploads/exercises/:exerciseId/:file` serving only names listed on an exercise created by the caller, with `X-Content-Type-Options: nosniff`, else 404
- [X] T045 [US4] In `docker/docker-compose.yml` add named volume `uploads` mounted at `/uploads` on `api` and `UPLOADS_DIR: /uploads`; make `apps/api/Dockerfile` create `/uploads`
- [X] T046 [US4] Add the image chooser to `apps/web/src/components/CreateExerciseDialog.tsx` (accept JPEG/PNG/WebP/GIF, up to 5 of at most 5 MB, list with remove, sent in chosen order as `images`)

**Checkpoint**: All four stories work.

---

## Phase 7: Polish & Cross-Cutting

- [X] T047 [P] Update `README.md`: sets, sorting, custom exercises, the `uploads` volume, backing up `db-data` before upgrading, recovering a failed migration with `prisma migrate resolve --rolled-back 0002_sets_custom_exercises`, and the new specs folder
- [X] T048 Run `pnpm -r typecheck` and `pnpm -r test` in Compose and fix failures
- [X] T049 Run the upgrade check and manual walkthrough in `specs/002-sets-sorting-custom-exercises/quickstart.md` (use a separate Compose project name so the existing `db-data` volume is not touched) and append a validation record to that file

---

## Dependencies & Execution Order

```text
Setup → Foundational → US1 → US2
                        └──→ US3 → US4
                 US2 + US4 → Polish → Phase 9 (linked weight and %1RM)
```

- **Phase 9** extends US1 and needs Phases 1–7 done; T050 and T051 are independent of it.

- **US1** needs Foundational. It is the MVP.
- **US2** needs US1 (it sorts exercises and sets).
- **US3** needs US1 (the picker lives in `ExerciseCard`). Independent of US2.
- **US4** needs US3 (images are part of the create form and endpoint).
- T004 follows T003; T005 and T007 follow T004 and T006; T009 follows T008.
- Same-file sequences: `service.ts` T017 → T018 → T019 → T037 → T044; `draftReducer.ts` T020 → T028; `docker-compose.yml` T019 → T045.

## Parallel Examples

- **Foundational**: T006, T010, T011, T012 after T003; T005 once T004 is written.
- **US1**: tests T013, T014, T015 together; T021 alongside T022 once T020 is done.
- **US2**: T026, T027 together; T029 alongside T028.
- **US3**: T033, T034 together; T036 alongside T035.
- **US4**: T041, T042 together; T043 alongside T045.

## Implementation Strategy

1. **MVP**: Phases 1–3. Stop, run the tests and the upgrade check, and validate sets.
2. Add US2 (sorting), then US3 (custom exercises), then US4 (images), validating at each checkpoint.
3. Finish with Phase 7.

The `0002` migration ships whole in Phase 2, including the catalog key, so the MVP already contains
the schema for US3 and US4.

---

## Phase 8: Convergence

- [X] T050 In `apps/web/src/components/SortableList.tsx`, leave the order unchanged when an item is dropped away from its list (`closestCenter` always reports a nearest sibling), keeping pointer, touch and keyboard sorting working, and cover the drop rule in `apps/web/tests/sorting.test.tsx` per spec Edge Cases "Dropping an item outside a valid position" (partial)
- [X] T051 In `apps/web/src/api/auth.ts`, remove cached queries other than `["me"]` when a login returns a different user than the one before (for example through `ReauthDialog`), so cached custom exercises and their details are not shown to another account, and add a web test per FR-018 (partial)

---

## Phase 9: User Story 1 addendum - Linked weight and %1RM, RPE calculated by default (FR-024 to FR-027)

**Goal**: In a block with both a weight and a percentage column, typing either one calculates the other from the exercise's 1RM, and the typed one is the **anchor** that survives 1RM changes. RPE is calculated afterwards and is calculated by default for new sets. The "Calculate from …" binding is removed. Design: [research.md](./research.md) R11–R14, [data-model.md](./data-model.md) "Cell sources in a set", [contracts/api.md](./contracts/api.md) `POST /api/calc/preview`.

**Independent Test**: [quickstart.md](./quickstart.md) "Linking check", steps 1–6.

**Anchor rule** (used by T059, T062 and T063; implement it once in `packages/shared` and import it):
- Only in a block with both a `WEIGHT` and a `PERCENTAGE` column.
- The `manual` one of weight and percentage is the anchor. If both are `manual` or carry no `source` (data saved before this change), the percentage is the anchor (FR-027). If neither has a value, there is no anchor.
- Without an anchor, a `computed` partner is left as is (nothing to compute it from).

### Tests

- [X] T052 [P] [US1] In `packages/shared/tests/table.test.ts` add: `cellError("PERCENTAGE", { value: null, source: "computed" })` is null and `{ value: null }` is "Enter a value."; a column sent with `boundPercentageColumnClientId` parses without that key (Zod strips it); `linkAnchor` (T056) returns `"percentage"` for both manual, both sourceless, manual percentage; `"weight"` for manual weight with computed percentage; `"none"` with no values or when the block lacks either column
- [X] T053 [P] [US1] In `apps/api/tests/calc.test.ts` add `computeRow` cases with a 1RM of 100: anchor percentage 80 → weight 80; anchor weight 85 → percentage 85; weight 77 with 1RM 110 → percentage 70 (`round1`); weight 0 → percentage null without `missingOneRepMax`; no 1RM → partner null with `missingOneRepMax: true`; RPE computed from the resolved weight in both directions. In `apps/api/tests/save.test.ts` add: saving a set with weight `manual` 85 returns percentage `computed` 85; changing the 1RM to 110 in the next save keeps weight 85 and returns percentage 77.3; a set with percentage `manual` 80 and weight `manual` 90 saves as weight `computed` 80 (FR-027); a `computed` weight sent with a wrong value is replaced; a block without a percentage column keeps a typed weight unchanged; `POST /api/calc/preview` with `anchor: "weight"` returns `percentage` and `anchor: "percentage"` returns `weight`. Update `apps/api/tests/helpers.ts` `fullBlock` to drop `boundPercentageColumnClientId` and any test relying on it (`grep -rn boundPercentage apps/api/tests`)
- [X] T054 [P] [US1] Extend `apps/api/tests/convertHistory.test.ts`: a program whose stored set has percentage `manual` 80 and weight `manual` 90 with a 1RM of 100, and a bound column in its latest snapshot, gets exactly one new entry after `appendConversionEntries()`; its weight becomes `computed` 80, `version` +1, `updatedAt` unchanged, chain verifies, old entries untouched; a set with an empty RPE cell stays without one; a second run adds nothing; a program already matching its latest snapshot gets no entry
- [X] T055 [P] [US1] In `apps/web/tests/calculations.test.tsx` (mock `/calc/preview` as the existing tests do) add: typing a weight makes the percentage "auto" and typing a percentage makes the weight "auto"; both inputs stay editable; the preview request carries `anchor`; clearing the anchor clears both; a new set in a block with an RPE column has an "auto" RPE; adding an RPE column gives every set without a typed RPE an "auto" one; clearing a typed RPE returns it to "auto". In `apps/web/tests/blockTable.test.tsx` add: the column dialog has no "Calculate from" checkbox; removing the percentage column turns calculated weights into typed weights with the same values and drops empty ones. Update `apps/web/tests/helpers.tsx` to drop `boundPercentageColumnClientId`

### Implementation

- [X] T056 [US1] In `packages/shared/src/schemas/cell.ts` let `cellError` accept `value: null` with `source: "computed"` for `PERCENTAGE` as well as `WEIGHT` and `RPE`. In `packages/shared/src/schemas/content.ts` remove `boundPercentageColumnClientId` from `columnSchema` (the default Zod object strips the key if an old client still sends it) and remove the binding check from `blockIssues`; add and export `linkAnchor(block, set): "weight" | "percentage" | "none"` implementing the anchor rule above. Check `packages/shared/src/index.ts` exports it
- [X] T057 [US1] In `packages/shared/src/schemas/calc.ts` change each `calcPreviewInput.rows` item to `{ key, exerciseId: uuid, anchor: z.enum(["percentage","weight","none"]), percentage?: positive, weight?: min(0), reps?: int min 1, rpeMode }` and `CalcPreviewResult` to `{ key, weight?: number|null, percentage?: number|null, rpe?: number|null, missingOneRepMax?: boolean }`
- [X] T058 [US1] In `apps/api/src/lib/calc/computeRow.ts` take `{ oneRepMax?, anchor, percentage?, weight?, reps?, rpeMode }`: `anchor "percentage"` → `weight = oneRepMax ? workingWeight(oneRepMax, percentage) : null`; `anchor "weight"` → `percentage = !oneRepMax ? null : weight > 0 ? round1(weight / oneRepMax * 100) : null`; then RPE from the resolved weight as today (`computeRpe`, keep using `@finegym/fitness-calc`); `missingOneRepMax` when there is no 1RM and the anchor is not `"none"` or RPE is computed. Add a one-line comment that weight and 1RM share the program unit (R-11), so the ratio needs no conversion
- [X] T059 [US1] Rewrite `apps/api/src/lib/calc/applyCalculations.ts` per set: find the weight, percentage, reps and RPE columns; `anchor = linkAnchor(block, set)`; call `computeRow`; write the anchor back as `{ value, source: "manual" }` and the partner as `{ value, source: "computed", missingOneRepMax? }`; with anchor `"none"` keep typed weight/percentage as `manual` (drop a `null` one) and leave a computed partner without a value source unchanged; RPE as today (computed only when its cell is `computed`, else kept as typed). Remove every use of `boundPercentageColumnClientId`. Update `previewCalculations` in `apps/api/src/modules/programs/service.ts` to pass `anchor`
- [X] T060 [US1] Update `prisma/schema.prisma`: remove `Column.boundPercentageColumnId`, its `Binding` relation and the back-relation on `Column`; write `prisma/migrations/0003_linked_weight_percentage/migration.sql` that drops the foreign key and the column (names must match what `prisma migrate diff` expects). In `apps/api/src/modules/programs/service.ts` remove the field from `loadContent` and `writeTree`
- [X] T061 [US1] Generalize `appendConversionEntries()` in `apps/api/src/modules/programs/service.ts` (keep the existing old-shape handling working): for every program, deleted ones included, in one transaction each, load the content, run `applyCalculations`, and if `canonical(toSnapshot(recalculated))` differs from the latest history snapshot, `writeTree` the recalculated content, increment `version` (leave `updatedAt`) and `appendHistory`; otherwise do nothing. Reuse the canonical JSON function the hash uses. `prisma/convertHistory.ts` and its Compose step stay as they are; update its log line to "Recorded the data conversion for N programs"
- [X] T062 [US1] In `apps/web/src/lib/draftReducer.ts`: drop `boundPercentageColumnClientId` from `ColumnInput`, `updateColumn` and `removeColumn`; `setCell` on a weight or percentage cell in a block with both columns stores the typed cell as `manual` and sets the partner to `{ value: null, source: "computed" }` (to be filled by the preview), and clearing the anchor deletes both cells; clearing an RPE cell sets `{ value: null, source: "computed" }`; `addSet` (and `addExercise`'s first set) puts a computed RPE cell when the block has an RPE column; `addColumn` of type RPE gives every set a computed RPE cell; `addColumn`/`updateColumn` that creates the pair for the first time leaves existing typed cells as anchors (the preview fills partners); removing either column of the pair, or changing its type away, runs `makeManual` on the other column; `applyCalc` writes `result.percentage` to the percentage column the same way it writes `result.weight`
- [X] T063 [US1] Update `apps/web/src/api/useCalcPreview.ts` to send one item per set with `anchor = linkAnchor(block, set)`, `percentage` when the anchor is percentage, `weight` when the anchor is weight or when there is no pair but RPE is computed; skip sets with anchor `"none"` and no computed RPE
- [X] T064 [US1] In `apps/web/src/components/SetTable.tsx` remove the `bound` prop; weight and percentage cells are always `Input`s showing the cell value (empty when `null`), with an "auto" mark when the cell is `computed`, and "1RM missing" plus "Set 1RM" when `missingOneRepMax`; typing dispatches `setCell` with `source: "manual"` for weight and percentage; RPE keeps the "auto" display and Auto/Manual button (FR-026). In `apps/web/src/components/ColumnDialog.tsx` remove the "Calculate from … and the 1RM" checkbox, the `bound` state and `boundPercentageColumnClientId` in the submitted input; the value-loss confirmation stays
- [X] T065 [US1] Remove remaining references: `grep -rn "boundPercentage\|Binding" apps packages prisma --include=*.ts --include=*.tsx --include=*.prisma | grep -v generated` must print nothing except migration `0001`/`0002` SQL; run `pnpm -r typecheck`
- [X] T066 [US1] Run `pnpm -r typecheck` and `pnpm -r test` in Compose, then the "Linking check" in `specs/002-sets-sorting-custom-exercises/quickstart.md` (step 6 on a separate Compose project started from the previous commit's data, as in T049) and append the result to its validation record; update `README.md` to describe linked weight and %1RM and the `0003` migration

**Checkpoint**: FR-024 to FR-027 pass their tests and the linking check; the history chain verifies after the upgrade.

### Phase 9 order

- T052–T055 together first (tests fail).
- T056 → T057 → T058 → T059 (shared before API calc); T060 → T061 (same file `service.ts` as T059, run after it).
- T062 → T063 → T064 (web; T062 and T063 import `linkAnchor` from T056).
- T065 → T066 last.
- Parallel: the API chain (T058–T061) and the web chain (T062–T064) once T056 and T057 are done.
