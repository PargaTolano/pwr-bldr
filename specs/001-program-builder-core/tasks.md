---
description: "Task list for Program Builder Core"
---

# Tasks: Program Builder Core (Auth, Program List, Program Detail)

**Input**: `specs/001-program-builder-core/` ([plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/api.md](./contracts/api.md), [quickstart.md](./quickstart.md))

**Tests**: Included. The constitution requires testable domain rules to be covered by tests, and quickstart.md lists the checks that must pass. Write each story's tests first and see them fail.

**Organization**: Grouped by user story. `[P]` = different files, no dependency on an unfinished task. `[US#]` = user story from spec.md.

## Conventions for every task

- TypeScript strict, ESM, camelCase functions and variables, PascalCase types; functions over classes.
- API modules contain exactly `routes.ts`, `service.ts`, `schema.ts`; `schema.ts` only re-exports from `@pwr-bldr/shared`.
- Zod schemas live only in `packages/shared/src/schemas` and are used by both API and web forms.
- Error body is `{ message: string, fieldErrors?: Record<string, string[]> }`; no stack traces or database text ever reach the client.
- Every program query is scoped by `ownerId` and `deletedAt: null`; not owned, deleted or unknown all return 404.
- Out of scope, do not create: `apps/worker`, modules `notes`, `coaching`, `shares`, `hub`, and trainee/coach columns in the database.
- Never edit `prisma/generated` by hand.

---

## Phase 1: Setup

- [X] T001 **Needs user approval first.** Add to `specs/001-program-builder-core/spec.md` after FR-019: "**FR-019a**: Every block MUST have exactly one exercise column, created with the block, which can be renamed but not removed or retyped. Each other column type MUST appear at most once per block." Then mark open design note 1 in `specs/001-program-builder-core/plan.md` as resolved.
- [X] T002 Create the pnpm workspace: `pnpm-workspace.yaml` (`apps/*`, `packages/*`), root `package.json` (`"type": "module"`, `"packageManager": "pnpm@9.15.9"`, scripts `test` = `pnpm -r test`, `typecheck` = `pnpm -r typecheck`), `tsconfig.base.json` (strict, `moduleResolution: "bundler"`, `noEmit`), `.gitignore` (node_modules, dist, prisma/generated, .env, *.swp) and `.dockerignore` (node_modules, .git, prisma/generated)
- [X] T003 [P] Create package `@pwr-bldr/shared` in `packages/shared/` (`package.json` with `exports` pointing at `src/index.ts`, dependency `zod`, Vitest, `tsconfig.json`, `src/index.ts`, `tests/`)
- [X] T004 [P] Create `apps/api/` (`package.json` with express@5, zod, express-session, connect-pg-simple, @node-rs/argon2, @finegym/fitness-calc@1.0.1, @prisma/client@^6, prisma@^6, tsx, vitest, supertest, `@pwr-bldr/shared: workspace:*`; scripts `start` = `tsx src/server.ts`, `test` = `vitest run`, `typecheck` = `tsc`; `tsconfig.json`; `vitest.config.ts` with `fileParallelism: false`)
- [X] T005 [P] Create `apps/web/` with Vite + React 19 + TypeScript, react-router, @tanstack/react-query, react-hook-form, @hookform/resolvers, Tailwind CSS and shadcn/ui (components in `apps/web/src/components/ui/`: button, input, label, textarea, select, dialog, alert-dialog, table, card, toast); dark theme default via `class="dark"` in `apps/web/index.html`; `apps/web/vite.config.ts` proxies `/api` to `process.env.API_URL ?? "http://localhost:3000"`; Vitest with jsdom and React Testing Library
- [X] T006 Create `apps/api/Dockerfile` (base `node:22-slim` with openssl, corepack pnpm; copy the whole workspace so tests of all packages run in this image; `pnpm install --frozen-lockfile`; `prisma generate`) and commit `pnpm-lock.yaml`
- [X] T007 Create `docker/docker-compose.yml` with `db` (`postgres:17`, volume, `pg_isready` healthcheck), `api` (built from `apps/api/Dockerfile` with context `..`, env `DATABASE_URL`, `DATABASE_URL_TEST` (database `pwr_bldr_test`), `SESSION_SECRET`, `EXERCISE_DATA_DIR`; port 3000; command: `prisma migrate deploy` then seed then start) and `web` (same image, command `pnpm --filter web dev --host`, env `API_URL=http://api:3000`, port 5173)

---

## Phase 2: Foundational (blocks all stories)

- [X] T008 Write `prisma/schema.prisma` (generator `prisma-client-js` with `output = "./generated"`, datasource PostgreSQL) with every model and constraint in data-model.md: `User` (email unique across all rows including deleted, `passwordHash`, `deletedAt?`), `Program` (ownerId, name, `UnitSystem IMPERIAL|METRIC`, `DayLabeling NUMBERED|WEEKDAYS` default NUMBERED, `version` default 1, `deletedAt?`, no trainee/coach fields), `Week` (position, unique per program), `Day` (position unique per week, `DayType TRAINING|REST`, `Weekday?` MON..SUN), `Block` (title, description?, notes default ""), `Column` (name, `ColumnType EXERCISE|SETS|REPS|WEIGHT|PERCENTAGE|RPE|RIR`, self-relation `boundPercentageColumnId?`), `Row` (position, exerciseId, `values Json`, `@@unique([blockId, exerciseId])`), `Exercise` (string id, name, instructions String[], images String[], equipment?, category?, level?, force?, mechanic?, primaryMuscles String[], secondaryMuscles String[]), `ProgramOneRepMax` (value Decimal(7,1), sourceWeight?, sourceReps?, unique per program+exercise), `ProgramHistory` (sequence unique per program, ownerId, snapshot Json, prevHash Char(64)?, hash Char(64) unique, createdAt; no cascade delete from Program), and `Session` mapped to the connect-pg-simple table (`session`: sid PK, sess Json, expire indexed). Week→Day→Block→Column/Row cascade on delete
- [X] T009 Generate the initial migration in `prisma/migrations/`, adding by hand `CREATE EXTENSION IF NOT EXISTS pg_trgm;` and a GIN trigram index on `Exercise.name`; create `apps/api/src/db.ts` exporting one PrismaClient from `prisma/generated`
- [X] T010 [P] Create `apps/api/src/middleware/errorHandler.ts` (typed error helpers for 400, 401, 403, 404, 409; Zod errors → 400 with dot-path `fieldErrors` such as `weeks.0.days.1.blocks.0.rows.2.exerciseId`; anything else → 500 with a generic message, logged server-side) and `apps/api/src/middleware/logger.ts` (method, path, status, duration; never bodies or passwords)
- [X] T011 [P] Create `apps/api/src/middleware/session.ts` (express-session + connect-pg-simple, cookie name `sid`, HttpOnly, SameSite=Lax, Secure when `NODE_ENV=production`, rolling 7-day expiry), `apps/api/src/middleware/requireAuth.ts` (401 without a session or when the user has `deletedAt`) and `apps/api/src/middleware/requireJson.ts` (POST/PUT/DELETE must send `Content-Type: application/json`, else 400)
- [X] T012 Create `apps/api/src/app.ts` (`createApp()`: logger, JSON parser with 2 MB limit, requireJson, session, router mount at `/api`, `requireAuth` on everything except `POST /api/auth/register` and `/api/auth/login`, error handler) and `apps/api/src/server.ts` (listen on 3000; fail fast if `DATABASE_URL` or `SESSION_SECRET` is missing)
- [X] T013 Create `apps/api/tests/helpers.ts` and `apps/api/tests/globalSetup.ts` (run `prisma migrate deploy` against `DATABASE_URL_TEST`, truncate tables between tests, helper returning a logged-in Supertest agent) and wire it in `apps/api/vitest.config.ts`
- [X] T014 [P] Create `apps/web/src/api/client.ts` (fetch wrapper: JSON headers on every request, `credentials: "include"`, throws `ApiError { status, message, fieldErrors }`) and `apps/web/src/lib/errorMessages.ts` (friendly message by status code and attempted action; fallback "Oops! Something happened, try again later?")
- [X] T015 [P] Create `apps/web/src/main.tsx` and `apps/web/src/App.tsx` with QueryClientProvider, a React Router **data router** (`createBrowserRouter`, needed for navigation blocking), toaster and an error boundary showing the friendly fallback

**Checkpoint**: `docker compose -f docker/docker-compose.yml up --build` starts all three services.

---

## Phase 3: User Story 1 - Register, log in, protected area (P1) 🎯 MVP

**Goal**: Accounts and sessions; only login and sign-up are visible without one.

**Independent Test**: Register, log out, log in; protected screens are reachable only while the session is active.

### Tests

- [X] T016 [P] [US1] Integration tests in `apps/api/tests/auth.test.ts`: register 201 starts a session; duplicate email differing only by case → 409 "This email is already in use."; email of a soft-deleted user → 409; password under 8 chars → 400; wrong password, unknown email and deleted account all → identical 401 "Email or password is incorrect."; logout 204 then `/api/auth/me` → 401
- [X] T017 [P] [US1] Web tests in `apps/web/tests/routeGuard.test.tsx`: no session → `/programs` and unknown paths redirect to `/login`; with a session `/login` and `/signup` redirect to `/programs`

### Implementation

- [X] T018 [P] [US1] Create `packages/shared/src/schemas/auth.ts`: `registerInput` = email (trimmed, lowercased, valid format) and password of 8–128 characters; `loginInput` = email (trimmed, lowercased) and password of 1–128 characters; export types from `packages/shared/src/index.ts`
- [X] T019 [US1] Implement `apps/api/src/modules/users/service.ts` and `schema.ts`: register (Argon2id hash; unique violation → 409), login (look up by normalized email; always verify against a dummy hash when unknown; reject `deletedAt`), current user
- [X] T020 [US1] Implement `apps/api/src/modules/users/routes.ts`: `POST /auth/register` (201 `{ user: { id, email } }`, regenerate session), `POST /auth/login` (200, regenerate session), `POST /auth/logout` (204, destroy session and clear cookie), `GET /auth/me`; mount in `apps/api/src/app.ts`
- [X] T021 [P] [US1] Create `apps/web/src/api/auth.ts` (useMe, useLogin, useRegister, useLogout; logout clears the query cache)
- [X] T022 [US1] Create `apps/web/src/routes/Login.tsx` and `apps/web/src/routes/Signup.tsx` using react-hook-form with the shared schemas, field errors, server messages for 401 and 409, and a link between them
- [X] T023 [US1] Create `apps/web/src/routes/RequireAuth.tsx` (loading state while `useMe` resolves, redirect to `/login` on 401, header with Programs link and Log out) and `apps/web/src/routes/PublicOnly.tsx`; register routes `/login`, `/signup`, `/programs`, `*` in `apps/web/src/App.tsx` (placeholder `/programs` page until US2)

**Checkpoint**: US1 works on its own.

---

## Phase 4: User Story 2 - See and create my programs (P1)

**Goal**: List owned programs; create, open and logically delete them. History starts at creation.

**Independent Test**: Create two programs; both appear with name, "—" for Trainee and Coach, and last update, newest first.

### Tests

- [X] T024 [P] [US2] Unit tests in `apps/api/tests/hash.test.ts`: first entry has null `prevHash`; same input gives same hash regardless of key order; changing any snapshot field, `ownerId` or `prevHash` changes the hash
- [X] T025 [P] [US2] Integration tests in `apps/api/tests/programs.test.ts`: create returns version 1 with no weeks and writes history entry 1; list is owner-only, sorted by `updatedAt` desc, with `trainee: null`, `coach: null`; another user's `GET` and `DELETE` → 404; `DELETE` only sets `deletedAt` (row still present) and hides the program; every program route without a session → 401

### Implementation

- [X] T026 [P] [US2] Create `packages/shared/src/schemas/program.ts`: `createProgramInput` = name (trimmed, 1–100), unitSystem `"IMPERIAL" | "METRIC"`, optional dayLabeling `"NUMBERED" | "WEEKDAYS"`; `programListItem` = `{ id, name, unitSystem, trainee: null, coach: null, updatedAt }`
- [X] T027 [P] [US2] Implement `apps/api/src/lib/hash/canonicalJson.ts` (recursive key sort, drops undefined) and `apps/api/src/lib/hash/historyHash.ts` (`sha256(canonicalJson({ content, ownerId, prevHash }))`, hex)
- [X] T028 [US2] Implement `apps/api/src/modules/history/service.ts` `appendHistory(tx, programId, ownerId, snapshot)`: next `sequence`, `prevHash` from the last entry, insert only (no update or delete functions)
- [X] T029 [US2] Implement `apps/api/src/modules/programs/service.ts` and `schema.ts`: list, create (program + history entry in one transaction), get full content tree (ordered by position, Decimal values converted to numbers, 404 rule), logical delete; routes `GET/POST /programs`, `GET /programs/:id`, `DELETE /programs/:id` in `apps/api/src/modules/programs/routes.ts`
- [X] T030 [P] [US2] Create `apps/web/src/api/programs.ts` (list, get, create, delete queries and mutations)
- [X] T031 [US2] Create `apps/web/src/routes/ProgramList.tsx` (table: Name, Trainee "—", Coach "—", Last update as local date and time; empty state; loading and error states; delete with confirm) and `apps/web/src/components/CreateProgramDialog.tsx` (name, unit system, day labeling; shared schema); add route `/programs/:id` rendering a title-only `apps/web/src/routes/ProgramDetail.tsx` with a "not found" state

**Checkpoint**: US1 and US2 work.

---

## Phase 5: User Story 3 - Weeks, days and blocks with Save/Discard (P1)

**Goal**: Edit a program's structure and block notes as a draft; Save writes one history entry.

**Independent Test**: Add two weeks, a training and a rest day, two blocks, delete one, Save, reload; the structure persists.

### Tests

- [X] T032 [P] [US3] Schema tests in `packages/shared/tests/structure.test.ts`: block title required; REST day with blocks rejected; WEEKDAYS requires a weekday per day, strictly increasing, no repeats (so at most 7 days); NUMBERED requires no weekday
- [X] T033 [P] [US3] Integration tests in `apps/api/tests/save.test.ts`: Save persists the tree in order, adds exactly one history entry, increments `version` and `updatedAt`; stale `baseVersion` → 409 and nothing changes; invalid tree → 400 with `fieldErrors` and nothing changes; another user → 404; changed `unitSystem` → 400; `GET /history/verify` returns `valid: true`, and `false` with `firstInvalidSequence` after a snapshot is tampered with directly in the DB
- [X] T034 [P] [US3] Web tests in `apps/web/tests/structureEditing.test.tsx`: add-block dialog requires a title; rest day offers no add-block; Discard (confirmed) restores the saved state; leaving with unsaved changes warns

### Implementation

- [X] T035 [US3] Create `packages/shared/src/schemas/content.ts`: `saveProgramInput { baseVersion: int, program }` and `programContent` exactly as in contracts/api.md. Constraints: program name 1–100; block `title` required 1–100 trimmed; `description` optional ≤1000; `notes` ≤5000 default ""; day `type` TRAINING|REST, REST has 0 blocks; `weekday` MON..SUN required iff WEEKDAYS and strictly increasing within a week; column/row/oneRepMax arrays accepted as empty (rules added in T045 and T063)
- [X] T036 [US3] Add `saveContent(userId, programId, input)` to `apps/api/src/modules/programs/service.ts`: one transaction that locks the program row (`SELECT ... FOR UPDATE`), checks ownership (404), `baseVersion` (409 "This program changed since you started editing. Reload to continue."), rejects a `unitSystem` change (400), validates, deletes and recreates the tree taking `position` from array order (keep supplied ids; percentage columns inserted before weight columns; an id collision → 400), appends one history entry with the full saved snapshot, bumps `version`; return saved content
- [X] T037 [US3] Add `PUT /programs/:id/content` to `apps/api/src/modules/programs/routes.ts`; implement `apps/api/src/modules/history/routes.ts` and `schema.ts` with `GET /programs/:id/history` (newest first: sequence, hash, prevHash, createdAt) and `GET /programs/:id/history/verify` (`{ valid, entries, firstInvalidSequence? }`), owner only; mount in `apps/api/src/app.ts`
- [X] T038 [US3] Create `apps/web/src/lib/draftReducer.ts`: draft of the whole program with `baseVersion` and `dirty`; actions add/remove week, add/remove day, set day type (TRAINING→REST drops blocks), set weekday, switch labeling (to WEEKDAYS blocked if any week has >7 days, else assign MON.. in order; to NUMBERED clears weekdays), add/remove block, set notes, rename program; client ids via `crypto.randomUUID()`
- [X] T039 [US3] Create `apps/web/src/components/WeekView.tsx`, `DayCard.tsx`, `BlockCard.tsx` (title, description, table placeholder, notes section under the table), `AddDayDialog.tsx` (rest or training, weekday when WEEKDAYS; disabled when the week already has a Sunday or 7 days) and `AddBlockDialog.tsx` (required title, optional description). Labels "Week N" and, when NUMBERED, "Day N" restarting each week. Confirm before removing a week, removing a block, or changing a day with blocks to rest
- [X] T040 [US3] Build `apps/web/src/routes/ProgramDetail.tsx`: view mode (read-only, no add/remove controls) and edit mode; Save sends `PUT`, maps `fieldErrors` onto fields, handles 409 with a reload prompt; Discard asks for confirmation; Save disabled while client validation fails
- [X] T041 [US3] Create `apps/web/src/components/UnsavedChangesGuard.tsx` (`useBlocker` + `beforeunload`, also covers Log out) and `apps/web/src/components/ReauthDialog.tsx` (on 401 during Save, log in inside a dialog without unmounting the draft, then retry); use both in `ProgramDetail.tsx`

**Checkpoint**: Program structure is editable and audited.

---

## Phase 6: User Story 4 - Columns and exercise rows (P1)

**Goal**: Typed block tables with exercise rows picked from the catalog.

**Independent Test**: Add Exercise, Sets, Reps, %1RM, Weight, RPE columns and two rows; a row without an exercise and RPE 11 are rejected.

### Tests

- [X] T042 [P] [US4] Schema tests in `packages/shared/tests/table.test.ts`: duplicate column name ignoring case; second column of the same type; missing or second EXERCISE column; row without exercise; duplicate exercise in a block (allowed across blocks); SETS/REPS < 1 or non-integer; PERCENTAGE ≤ 0 (105 allowed); negative WEIGHT; RPE 0.5, 11, 7.3 rejected and 7.5 accepted; RIR negative or non-integer; PERCENTAGE or RIR without WEIGHT
- [X] T043 [P] [US4] Integration tests in `apps/api/tests/tables.test.ts`: round trip of columns and rows; unknown `exerciseId` → 400; `GET /exercises?query=` is case-insensitive, limited, returns `[]` when nothing matches and needs a session
- [X] T044 [P] [US4] Web tests in `apps/web/tests/blockTable.test.tsx`: RPE displays as `@8` / `@7.5`; weight header shows kg or lbs; invalid cells show field errors and block Save; view mode is read-only

### Implementation

- [X] T045 [US4] Create `packages/shared/src/schemas/cell.ts` and extend `content.ts`. Columns: name 1–50, unique in block ignoring case; `type` EXERCISE|SETS|REPS|WEIGHT|PERCENTAGE|RPE|RIR; exactly one EXERCISE column, at most one of each other type (FR-019a); `boundPercentageColumnClientId` only on WEIGHT and pointing to the block's PERCENTAGE column. Rows: `exerciseId` required and unique per block. Cells: SETS/REPS `{value: int ≥1}`; PERCENTAGE `{value: >0}`; WEIGHT `{value: ≥0 | null, source: "manual"|"computed", missingOneRepMax?: true}`; RPE `{value: 1–10 step 0.5 | null (computed only), source, missingOneRepMax?}`; RIR `{value: int ≥0}`. Row rule: PERCENTAGE or RIR present ⇒ WEIGHT value not null
- [X] T046 [US4] In `apps/api/src/modules/programs/service.ts` persist and read columns and rows (cells stored keyed by column id), returning 400 with the row path for unknown `exerciseId`
- [X] T047 [US4] Extend `apps/api/Dockerfile` with a build stage that downloads `https://github.com/yuhonas/free-exercise-db/archive/1970b4a8326c2e2f65d289aca7f9b7420fddf48e.tar.gz` and copies only `dist/exercises.json` and `exercises/<id>/*.jpg` into `/opt/exercise-data`; set `EXERCISE_DATA_DIR=/opt/exercise-data`
- [X] T048 [P] [US4] Create `prisma/seed.ts`: idempotent upsert of every record in `$EXERCISE_DATA_DIR/dist/exercises.json` into `Exercise` (id, name, instructions, images, equipment, category, level, force, mechanic, primaryMuscles, secondaryMuscles); confirm the compose `api` command runs it
- [X] T049 [US4] Add `GET /exercises?query&limit` (1–50, default 20, `ILIKE`, returns `[{ id, name, equipment }]`) to `apps/api/src/modules/programs/service.ts`, `routes.ts` and `packages/shared/src/schemas/exercise.ts`
- [X] T050 [P] [US4] Create `apps/web/src/api/exercises.ts` and `apps/web/src/components/ExercisePicker.tsx` (debounced search, keyboard selectable, "No exercises found", exercises already in the block disabled)
- [X] T051 [US4] Add column and row actions to `apps/web/src/lib/draftReducer.ts`: new block gets an "Exercise" column; add/rename/reorder/remove column (EXERCISE not removable or retypable); change type (confirm, clear values invalid for the new type); removing a bound percentage column unbinds the weight and keeps its value as manual; add/edit/remove row
- [X] T052 [US4] Create `apps/web/src/components/ColumnDialog.tsx` (name and type; used types unavailable) and `apps/web/src/components/ProgramTable.tsx` (typed cell inputs, `@` prefix for RPE, unit label from the program, field errors, read-only in view mode); use it in `BlockCard.tsx`

**Checkpoint**: All P1 stories work; programs are fully authorable with manual values.

---

## Phase 7: User Story 5 - Exercise details (P2)

**Goal**: Dialog with name, instructions, images and equipment.

**Independent Test**: Click an exercise in a row and see all four.

### Tests

- [X] T053 [P] [US5] Integration tests in `apps/api/tests/exercises.test.ts`: detail shape; unknown id → 404; image served with a session, 401 without; path traversal such as `..%2F..` → 404
- [X] T054 [P] [US5] Web tests in `apps/web/tests/exerciseDialog.test.tsx`: order is name, instructions, images, equipment; null or "body only" equipment shows "No equipment required"; a failed image shows a placeholder

### Implementation

- [X] T055 [US5] Add `GET /exercises/:id` (`{ id, name, instructions, images: ["/api/exercise-images/..."], equipment, primaryMuscles, secondaryMuscles }`) to `apps/api/src/modules/programs/service.ts`, `routes.ts` and `packages/shared/src/schemas/exercise.ts`
- [X] T056 [US5] In `apps/api/src/app.ts` serve `$EXERCISE_DATA_DIR/exercises` read-only at `/api/exercise-images` behind `requireAuth`
- [X] T057 [US5] Create `apps/web/src/components/ExerciseDetailDialog.tsx` and open it from the exercise cell in `ProgramTable.tsx` (both modes; in edit mode a separate control changes the exercise)

**Checkpoint**: US5 works.

---

## Phase 8: User Story 6 - 1RMs, computed weights and RPE (P2)

**Goal**: Program 1RMs drive bound weights and computed RPE, live in the draft and recomputed on Save.

**Independent Test**: 1RM 100 kg, Weight bound to %1RM, 80% → 80 kg; computed RPE appears from weight and reps.

### Tests

- [X] T058 [P] [US6] Unit tests in `apps/api/tests/calc.test.ts`: 1RM = mean of the seven `calculateAllFormulas` values, rounded to 0.1 (90 kg × 5 → 103.9); reps 0 or 21 rejected; working weight = round1(1RM × % / 100) including 82.5% and 105%; RPE = clamp(10 − (estimateRepsAtWeight(1RM, weight) − reps), 1, 10); the same lift in lbs and kg gives equivalent results within 0.1 (R-11)
- [X] T059 [P] [US6] Integration tests in `apps/api/tests/oneRepMax.test.ts`: `/calc/one-rep-max` and `/calc/preview`; Save overwrites tampered computed values; missing 1RM gives `missingOneRepMax: true` and fails Save for a percentage row; changing a 1RM updates all dependent cells
- [X] T060 [P] [US6] Web tests in `apps/web/tests/calculations.test.tsx`: "1RM missing" with a set-1RM action; computed versus manual RPE marking; manual value is kept after a 1RM change

### Implementation

- [X] T061 [P] [US6] Implement `apps/api/src/lib/calc/units.ts` (wraps `kgToLbs`, `lbsToKg`), `oneRepMax.ts` (mean of seven, reps integer 1–20), `workingWeight.ts` and `rpe.ts` as specified in research.md R1–R4
- [X] T062 [P] [US6] Create `packages/shared/src/schemas/calc.ts`: `oneRepMaxInput { weight >0, reps int 1..20 }`, `calcPreviewInput` and response exactly as in contracts/api.md, with `rpe` nullable
- [X] T063 [US6] Extend `packages/shared/src/schemas/content.ts`: `oneRepMaxes[] { exerciseId, value >0 (≤ 999999.9), sourceWeight? >0, sourceReps? int 1..20 }`, unique `exerciseId`
- [X] T064 [US6] Add `applyCalculations(program)` in `apps/api/src/lib/calc/applyCalculations.ts` and call it in `saveContent` **before** the row rule validation (so structural validation runs, then calculation, then PERCENTAGE/RIR ⇒ WEIGHT); persist and return 1RMs; include them in the history snapshot
- [X] T065 [US6] Add `POST /calc/one-rep-max` and `POST /calc/preview` (stateless) to `apps/api/src/modules/programs/routes.ts` and `service.ts`
- [X] T066 [US6] Create `apps/web/src/components/OneRepMaxPanel.tsx` (set per exercise directly or estimate from weight × reps, shown read-only in view mode); add 1RM actions to `draftReducer.ts`
- [X] T067 [US6] Add weight binding to `ColumnDialog.tsx`, the RPE computed/manual toggle and "1RM missing" indicator to `ProgramTable.tsx`, and `apps/web/src/api/useCalcPreview.ts` (300 ms debounce, ignores stale responses) applied to the draft

**Checkpoint**: All six stories work.

---

## Phase 9: Polish & Cross-Cutting

- [X] T068 [P] Create `apps/api/tests/protectedRoutes.test.ts` that walks every route in contracts/api.md without a session (expects 401) and with a second user against the first user's program (expects 404) (SC-003, SC-004)
- [X] T069 [P] Accessibility and responsive pass over `apps/web/src/components/` and `routes/`: labelled inputs, dialog focus, keyboard use, horizontal scroll for wide tables on small screens
- [X] T070 [P] Create `README.md` at the repo root with the run and test commands from quickstart.md
- [X] T071 Run `docker compose -f docker/docker-compose.yml run --rm api pnpm -r typecheck` and `pnpm -r test`; fix failures
- [X] T072 From a clean volume, run the full quickstart.md walkthrough, check SC-006 and SC-007 (search and dialog under 1 s), and record results in `specs/001-program-builder-core/quickstart.md`

---

## Dependencies & Execution Order

```text
Setup → Foundational → US1 → US2 → US3 → US4 ─┬→ US5 ─┬→ Polish
                                              └→ US6 ─┘
```

- The stories build on each other: programs need an owner (US1), structure needs a program (US2), tables need blocks (US3).
- US5 and US6 are independent of each other; both edit `ProgramTable.tsx` (T057, T067), so do those two tasks one at a time.
- T001 must be done before T032 onward.
- Within a story: tests → shared schemas → API → web.

## Parallel Examples

- **Setup**: T003, T004, T005
- **Foundational**: T010, T011, T014, T015
- **US1**: T016, T017, T018
- **US2**: T024, T025, T026, T027
- **US3**: T032, T033, T034
- **US4**: T042, T043, T044; then T048 and T050
- **US5**: T053, T054
- **US6**: T058, T059, T060; then T061, T062

## Implementation Strategy

- **MVP**: Phases 1–3 (US1) prove the stack, Compose setup and auth. The first version useful to a user is Phases 1–6 (all P1 stories).
- **Increments**: finish a phase, run its Independent Test, commit, then continue. US5 and US6 can ship in either order.
