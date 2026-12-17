---
description: "Task list for Program Sharing, List Tabs, Duplication and Set Completion"
---

# Tasks: Program Sharing, List Tabs, Duplication and Set Completion

**Input**: `specs/003-sharing-duplication-completion/` ([plan.md](./plan.md), [spec.md](./spec.md), [research.md](./research.md), [data-model.md](./data-model.md), [contracts/api.md](./contracts/api.md), [quickstart.md](./quickstart.md))

**Tests**: Included. The constitution requires testable domain rules (R-02 to R-06, R-08 to R-10, R-15, R-16, R-18) to be covered by tests. Write each story's tests first and see them fail.

**Organization**: Grouped by user story, in priority order: US1 (P1), US2 (P2), US4 (P2), US3 (P3). `[P]` = different files, no dependency on an unfinished task. `[US#]` = user story from spec.md.

## Conventions for every task

- TypeScript strict, ESM, camelCase functions and variables, PascalCase types; functions over classes.
- API modules contain exactly `routes.ts`, `service.ts`, `schema.ts`; `schema.ts` only re-exports from `@pwr-bldr/shared`. New modules: `apps/api/src/modules/shares` and `apps/api/src/modules/coaching`. The access check lives in `apps/api/src/lib/access/programAccess.ts`.
- Zod schemas live only in `packages/shared/src/schemas` and are used by both API and web forms.
- Error body is `{ message: string, fieldErrors?: Record<string, string[]> }`. Use `badRequest`, `forbidden`, `notFound`, `conflict` from `apps/api/src/middleware/errorHandler.ts`. No role on a program → 404 "Program not found."; a role that may see it but not do the action → 403.
- History entries are append-only (R-08): only `appendHistory` in `apps/api/src/modules/history/service.ts` writes them. `ownerId` of an entry is always the program's owner at that moment, never the acting user.
- Shares are never deleted (R-10): set `revokedAt`.
- Roles and allowed actions: the table in [research.md R2](./research.md#r2-one-access-check-for-every-program-route).
- Never edit `prisma/generated` by hand.
- Tests run in Compose: `docker compose -f docker/docker-compose.yml run --rm api pnpm -r test` (rebuild with `--build` after code changes).

---

## Phase 1: Setup

- [X] T001 [P] Add shadcn `tabs` and `checkbox` components built on the existing `radix-ui` dependency, in the same style as `apps/web/src/components/ui/dialog.tsx`, as `apps/web/src/components/ui/tabs.tsx` and `apps/web/src/components/ui/checkbox.tsx` (no new package)

---

## Phase 2: Foundational (Blocking Prerequisites)

**Purpose**: New data shape, snapshot shape and access check. Every story needs them.

- [X] T002 Update `prisma/schema.prisma` per [data-model.md](./data-model.md): add `enum ShareLevel { FULL VIEW_COPY TRAINEE }` and `enum SetStatus { PENDING COMPLETED ATTEMPTED }`; add model `ProgramShare` (`id` uuid PK default uuid, `programId` uuid → Program, `recipientId` uuid → User, `sharedById` uuid → User, `level ShareLevel`, `createdAt` timestamptz default now, `revokedAt DateTime? @db.Timestamptz(3)`, `@@index([recipientId, revokedAt])`, `@@index([programId])`; name the two User relations `"ShareRecipient"` and `"ShareSharedBy"`); on `Program` add `copiedFromId String? @db.Uuid` (self relation `"ProgramCopies"`, no cascade) and `editVersion Int @default(1)`; on `Column` add `feedbackable Boolean @default(false)`; on `ExerciseSet` add `status SetStatus @default(PENDING)`, `notes String @default("")`, `performed Json @default("{}")`, `feedbackMeta Json @default("{}")`
- [X] T003 Write `prisma/migrations/0004_sharing_feedback/migration.sql` matching T002 (generate with `prisma migrate diff`, then edit): after adding `editVersion`, run `UPDATE "Program" SET "editVersion" = "version"`; add the partial unique index `CREATE UNIQUE INDEX "ProgramShare_active_key" ON "ProgramShare"("programId", "recipientId") WHERE "revokedAt" IS NULL` (Prisma cannot express it; add a `///` comment on the model in `prisma/schema.prisma` saying so)
- [X] T004 [P] Extend `apps/api/tests/migration.test.ts`: run migrations up to `0003` in a scratch schema, insert a program with a set and a column, run `0004`, and assert the set has `status = 'PENDING'`, `notes = ''`, `performed = '{}'`, the column `feedbackable = false`, and `editVersion = version`; assert two active shares of one program to one recipient violate `ProgramShare_active_key` while a revoked one does not
- [X] T005 Create `packages/shared/src/schemas/share.ts`: `SHARE_LEVELS = ["FULL", "VIEW_COPY", "TRAINEE"]`, `shareLevel` enum, `SET_STATUSES = ["PENDING", "COMPLETED", "ATTEMPTED"]`, `setStatus` enum, `ProgramRole = "OWNER" | "FULL" | "VIEW_COPY" | "TRAINEE"`; `setNotes = z.string().max(500, "Use at most 500 characters.")`; `shareInput = { email: (same normalisation as auth.ts: trim, lower-case, z.email("Enter a valid email address.")), level: shareLevel }`; `feedbackInput = { version: int ≥ 1, status?: setStatus, notes?: setNotes, performed?: record(columnId uuid → number | null) }` refined with "Change at least one field." when none of the three is present; export types; export the file from `packages/shared/src/index.ts`. Reuse the `email` schema by exporting it from `packages/shared/src/schemas/auth.ts`
- [X] T006 Update `packages/shared/src/schemas/content.ts`: `columnSchema` gains `feedbackable: z.boolean().default(false)`; `setSchema` gains `status: setStatus.default("PENDING")`, `notes: setNotes.default("")`, `performed: z.record(z.string(), z.number()).default({})`; in `blockIssues`, for each set, add "Unknown column." on `…sets.s.performed.<columnId>` for a key that is not a block column, and the `cellError(column.type, { value, source: "manual" })` message on that path for an invalid value; `ProgramContent` gains `editVersion: number` and `access: { role: ProgramRole; coach: string | null; trainee: string | null }`
- [X] T007 Update `packages/shared/src/schemas/program.ts`: `ProgramListItem` becomes `{ id, name, unitSystem, updatedAt, relation: "OWNED" | "COACHED" | "SHARED", level: ShareLevel | null, trainee: string | null, coach: string | null }`
- [X] T008 [P] Add tests to `packages/shared/tests/structure.test.ts` and fixtures in `packages/shared/tests/fixtures.ts`: defaults (`PENDING`, `""`, `{}`, `feedbackable: false`) are filled in by parsing; notes of 501 characters fail with "Use at most 500 characters."; a performed key that is not a block column gives "Unknown column."; performed RPE 10.5 and performed reps 2.5 fail with the column's message; `feedbackInput` with only `version` fails; `shareInput` lower-cases the email
- [X] T009 Update `apps/api/src/modules/programs/service.ts` `loadContent` and `toSnapshot`: load and return `feedbackable` on columns and `status`, `notes`, `performed` on sets; return `editVersion`; never return or snapshot `feedbackMeta`; `writeTree` writes `feedbackable`, `status`, `notes`, `performed` (and `feedbackMeta`, passed in separately, defaulting to `{}`); `appendConversionEntries` needs no change beyond this (the snapshot shape change makes it append one entry per program, R-08) but must also increment `editVersion` with `version`
- [X] T010 Update `apps/api/tests/helpers.ts` (`reset` truncates `"ProgramShare"` too; add `shareProgram(agent, programId, email, level)` and `twoUsers()`/`threeUsers()` helpers returning logged-in agents) and the existing API tests whose expected snapshots or content changed in `apps/api/tests/save.test.ts`, `apps/api/tests/tables.test.ts`, `apps/api/tests/convertHistory.test.ts` so the suite passes again
- [X] T011 Create `apps/api/src/lib/access/programAccess.ts`: `getProgramAccess(tx, userId, programId)` returns `{ role: ProgramRole, program: { id, ownerId, version, editVersion }, coach: string | null, trainee: string | null }` or throws `notFound("Program not found.")` (program missing, logically deleted, or user has no role). `OWNER` when `ownerId = userId`; otherwise the level of the user's active `ProgramShare` (`revokedAt: null`) on that program. Coach and trainee: emails of the program's owner and recipient when it has an active `TRAINEE` share. Add `requireRole(access, roles, message?)` that throws `forbidden()` when the role is not in `roles`. Define the action → roles map from research R2 as constants (`CAN_VIEW`, `CAN_EDIT = [OWNER, FULL]`, `CAN_FEEDBACK = [OWNER, FULL, TRAINEE]`, `CAN_COPY = [OWNER, FULL, VIEW_COPY]`, `OWNER_ONLY = [OWNER]`)
- [X] T012 Switch existing program routes to the access check in `apps/api/src/modules/programs/service.ts`: `getProgram` allows `CAN_VIEW` and returns `access`; `saveContent` allows `CAN_EDIT`, compares `input.baseVersion` with `editVersion` (409 message unchanged), increments both `version` and `editVersion`, and appends history with the program's `ownerId` (not the caller); `deleteProgram` allows `OWNER_ONLY` (FULL gets 403). In `apps/api/src/modules/history/service.ts` replace `assertOwned` with `getProgramAccess` + `requireRole(OWNER_ONLY)`
- [X] T013 Update the web client for the new content shape: `apps/web/src/api/programs.ts` types; `apps/web/src/routes/ProgramDetail.tsx` sends `baseVersion: draft.editVersion` on save; `apps/web/src/lib/draftReducer.ts` `newSet` returns `status: "PENDING", notes: "", performed: {}`, `addColumn` sets `feedbackable: false`, and `duplicateSet` copies values but resets `status`, `notes`, `performed`; update `apps/web/tests/helpers.tsx` fixtures (`access: { role: "OWNER", coach: null, trainee: null }`, `editVersion`) so the web suite passes

**Checkpoint**: all existing suites pass; an owner sees no difference in the app.

---

## Phase 3: User Story 1 - Share a program with another user (Priority: P1) 🎯 MVP

**Goal**: Owners share at Full, View and copy, or Trainee (coached copy); recipients see and use the program at exactly that level; owners revoke; revoking a trainee ends coaching.

**Independent Test**: [quickstart.md](./quickstart.md) scenarios 1–6, 18–20 and 22.

### Tests

- [X] T014 [P] [US1] Write `apps/api/tests/access.test.ts`: for each role (OWNER, FULL, VIEW_COPY, TRAINEE, none) call `GET /programs/:id`, `PUT …/content`, `DELETE /programs/:id`, `POST …/copy`, `GET/POST …/shares`, `DELETE …/shares/:id`, `GET …/history` and assert the status from the research R2 table (200/201/204 allowed, 403 seen-but-not-allowed, 404 no role); a revoked share and a logically deleted program give 404 (FR-012, SC-002)
- [X] T015 [P] [US1] Write `apps/api/tests/shares.test.ts`: share FULL by email (mixed case accepted); 400 on `email` for empty, invalid, unknown, logically deleted and own address with the messages "Enter a valid email address.", "No active account uses this email.", "You cannot share a program with yourself."; re-share FULL → VIEW_COPY leaves exactly one active row and one revoked row (R-16); FULL → TRAINEE revokes the share of the original and returns `coachedCopyId`; TRAINEE twice creates two coached copies; sharing the original at FULL to a user who is trainee on a copy leaves the copy's TRAINEE share active; `GET …/shares` lists only active shares with `recipientEmail`; revoke FULL → 204 and the recipient gets 404; no share rows are ever deleted (R-10)
- [X] T016 [P] [US1] Write `apps/api/tests/coaching.test.ts`: a TRAINEE share creates a copy owned by the sharer with `copiedFromId` = original, new ids for every week, day, block, column, exercise and set, the same values, 1RMs and feedbackable flags, all sets `PENDING` with empty notes and performed; editing the original does not change the copy and vice versa (R-02, SC-008); the copy's history starts with one entry owned by the coach; revoking the TRAINEE share returns `{ newOwnerEmail }`, sets `ownerId` to the trainee, sets `revokedAt`, bumps `version` and `editVersion`, appends one entry with the same snapshot and the trainee as `ownerId`, and `history/verify` (as the trainee) is valid (R-09, FR-013a); the former coach then gets 404; a failure injected after the owner update rolls back the whole transaction (SC-009)
- [X] T017 [P] [US1] Write `apps/api/tests/copy.test.ts`: VIEW_COPY and FULL recipients and the owner can `POST …/copy` (201 `{ id }`), TRAINEE gets 403; the copy is owned by the caller, independent, has all sets `PENDING`, and its first history entry is owned by the caller
- [X] T018 [P] [US1] Extend `apps/api/tests/exercises.test.ts`: a custom exercise used in a program shared with B is returned by `GET /exercises/:id` and its image by `GET /uploads/exercises/:id/:file` for B, is absent from B's `GET /exercises?query=`, and a FULL recipient can save the program containing it; another user's custom exercise not in any program B can open is still 404 (FR-011)
- [X] T019 [P] [US1] Write `apps/web/tests/sharing.test.tsx`: Share button shown for OWNER in viewing mode only and never for other roles; the dialog lists current shares, shows field errors from a 400 under the email field, and asks for confirmation before revoking (trainee revoke warns that coaching ends and ownership moves); "Copy to my programs" shown for VIEW_COPY and FULL and navigates to the new program; for VIEW_COPY and TRAINEE no Edit button is shown; a 404 after access is revoked shows "You no longer have access to this program."

### Implementation

- [X] T020 [US1] Add `copyProgram(tx, sourceId, newOwnerId)` to `apps/api/src/modules/programs/service.ts` per research R7: load content, give new uuids to every week, day, block, column, block exercise and set, remap `values` and `performed` keys to the new column ids, then reset each set to `status: "PENDING"`, `notes: ""`, `performed: {}`, `feedbackMeta: {}`; keep `feedbackable`, 1RMs, name, unit system and day labeling; create the program with `ownerId = newOwnerId` and `copiedFromId = sourceId`; `writeTree`; `appendHistory(tx, newId, newOwnerId, snapshot)`; return the new id
- [X] T021 [US1] Add `copyToMyPrograms(userId, programId)` (`CAN_COPY`) to `apps/api/src/modules/programs/service.ts` and route `POST /programs/:id/copy` → 201 `{ id }` in `apps/api/src/modules/programs/routes.ts`
- [X] T022 [US1] Change exercise visibility in `apps/api/src/modules/programs/service.ts` per research R9: `getExercise` and `findExerciseImage` also allow an exercise used (via `BlockExercise` or `ProgramOneRepMax`) in a non-deleted program the user owns or holds an active share of; `assertExercisesExist` accepts an exercise that is visible in search **or** already used in the stored program being saved; `searchExercises` unchanged
- [X] T023 [P] [US1] Create `apps/api/src/modules/coaching/schema.ts` (re-exports only) and `apps/api/src/modules/coaching/service.ts` with `endCoaching(tx, share)`: lock the program row (`SELECT … FOR UPDATE`), set `revokedAt = now()` on the share, set `Program.ownerId = share.recipientId`, increment `version` and `editVersion`, then `appendHistory(tx, programId, recipientId, toSnapshot(loadContent(...)))` (export `loadContent`/`toSnapshot` helpers from the programs service for this); return the new owner's email. Create `apps/api/src/modules/coaching/routes.ts` exporting an empty `coachingRouter` (the revoke route lives in `shares`; coaching exposes no route of its own this iteration)
- [X] T024 [US1] Create `apps/api/src/modules/shares/schema.ts` (re-export `shareInput`, `ShareLevel` from `@pwr-bldr/shared`) and `apps/api/src/modules/shares/service.ts`: `listShares(userId, programId)` (`OWNER_ONLY`, active only, `{ id, recipientEmail, level, createdAt }`); `share(userId, programId, input)` (`OWNER_ONLY`) in one transaction: find an active user by email (`deletedAt: null`) or 400 on `email` "No active account uses this email."; 400 "You cannot share a program with yourself." for the caller; revoke the caller's active share of this program with that recipient if any; for FULL/VIEW_COPY create the share on this program; for TRAINEE call `copyProgram(tx, programId, userId)` and create a TRAINEE share on the copy with `sharedById = userId`; return `{ share, coachedCopyId }`; `revoke(userId, programId, shareId)` (`OWNER_ONLY`; 404 when not an active share of this program): FULL/VIEW_COPY → set `revokedAt`; TRAINEE → `endCoaching` and return `{ newOwnerEmail }`
- [X] T025 [US1] Create `apps/api/src/modules/shares/routes.ts`: `GET /programs/:id/shares` → 200, `POST /programs/:id/shares` → 201, `DELETE /programs/:id/shares/:shareId` → 204 for FULL/VIEW_COPY or 200 `{ newOwnerEmail }` for TRAINEE; uuid params parsed like `programId` in `apps/api/src/modules/programs/routes.ts`; mount `sharesRouter` and `coachingRouter` after `requireAuth` in `apps/api/src/app.ts`
- [X] T026 [P] [US1] Create `apps/web/src/api/shares.ts`: `useShares(programId)`, `useShare(programId)` (invalidates `["shares", id]` and `["programs"]`), `useRevokeShare(programId)` (same invalidation, plus `["program", id]`), and `useCopyProgram()` (invalidates `["programs"]`, returns `{ id }`)
- [X] T027 [US1] Create `apps/web/src/components/ShareDialog.tsx` using `Modal`/`Field`/`NativeSelect`: email input validated with `shareInput` from `@pwr-bldr/shared` before sending; level select with labels "Full permissions", "View and copy only", "Trainee (coach this person)" and a one-line description of each level; server `fieldErrors.email` shown under the field; success toast ("Shared with <email>." or "Coaching copy created for <email>."); list of current shares (email, level label, Revoke button); revoke goes through `ConfirmDialog` with, for TRAINEE, "Coaching ends. <email> becomes the owner of this copy and you lose access to it."
- [X] T028 [US1] Update `apps/web/src/routes/ProgramDetail.tsx` by `saved.access.role`: Share button (opens `ShareDialog`) only when `role === "OWNER"` and not editing (FR-002); Edit only for OWNER and FULL; "Copy to my programs" for OWNER, FULL and VIEW_COPY, navigating to the new program; show "Coach: <email>" / "Trainee: <email>" under the title when set; after a TRAINEE revoke navigate to `/programs` with a toast; on a 404 from load or save show "You no longer have access to this program." with a link back to the list
- [X] T029 [US1] Update `apps/web/src/components/ExerciseDetailDialog.tsx` only if needed so it loads details by id for any exercise in the open program (no change to `ExercisePicker` search)

**Checkpoint**: T014–T019 pass; quickstart scenarios 1–6, 18–20, 22 work by hand.

---

## Phase 4: User Story 2 - Program list tabs (Priority: P2)

**Goal**: Four tabs, All, Owned, Shared and Coached, over every program the user can open.

**Independent Test**: [quickstart.md](./quickstart.md) scenario 21.

### Tests

- [X] T030 [P] [US2] Write `apps/api/tests/list.test.ts`: `GET /programs` returns owned (`relation: "OWNED"`, `level: null`), coached copies (`"COACHED"`, trainee email set, coach = caller's email), and shared programs (`"SHARED"`, `level` set; for TRAINEE, coach email set and trainee = caller's email), most recently updated first; revoked shares and logically deleted programs are absent; after coaching ends the copy is `OWNED` for the former trainee and absent for the former coach (FR-015, FR-016)
- [X] T031 [P] [US2] Write `apps/web/tests/programList.test.tsx`: All selected by default with every program; Owned, Shared and Coached each show only their relation; each empty tab shows its own message ("You have no programs of your own yet.", "Nobody has shared a program with you yet.", "You are not coaching anyone yet."); trainee and coach columns show emails or "—"; Delete shown only for owned and coached rows; no other filter control exists (FR-014, FR-017)

### Implementation

- [X] T032 [US2] Rewrite `listPrograms` in `apps/api/src/modules/programs/service.ts` per research R10: one query for programs owned by the user (`deletedAt: null`) including active TRAINEE shares with recipient email, plus one for active shares where `recipientId = userId` on non-deleted programs including program owner email; map to `ProgramListItem` (COACHED when an owned program has an active TRAINEE share); merge and sort by `updatedAt` desc
- [X] T033 [US2] Update `apps/web/src/routes/ProgramList.tsx`: `Tabs` from T001 with values `all | owned | shared | coached` (labels All, Owned, Shared, Coached), filter `usePrograms()` data client-side by `relation`, per-tab empty messages from T031, keep the table columns and order, show Delete only when `relation !== "SHARED"`, and show the level ("Full", "View and copy", "Trainee") next to the name for shared rows

**Checkpoint**: T030–T031 pass; each tab matches quickstart scenario 21.

---

## Phase 5: User Story 4 - Set completion status and set notes (Priority: P2)

**Goal**: Status as the fixed first column; set notes on Attempted sets; feedbackable columns with performed values; feedback saved immediately outside editing mode; merges and R-18 ordering.

**Independent Test**: [quickstart.md](./quickstart.md) scenarios 7–14.

### Tests

- [X] T034 [P] [US4] Write `apps/api/tests/feedback.test.ts` for `PATCH /programs/:id/sets/:setId/feedback`: OWNER, FULL and TRAINEE can set `status`; VIEW_COPY gets 403; unknown set or a set of another program gets 404; `notes` is refused (400 on `notes`, "Set notes are only for attempted sets.") unless the resulting status is `ATTEMPTED`; notes over 500 characters give 400; changing status away from `ATTEMPTED` keeps the notes; TRAINEE writing `performed` for a column that is not feedbackable gets 403; `performed` values follow the column's rules (400 on `performed.<columnId>`) and `null` clears; prescribed `values` never change; each write bumps `version` but not `editVersion` and appends exactly one history entry with the program owner as `ownerId` (FR-025 to FR-028, R-04, R-08)
- [X] T035 [P] [US4] Add R-18 cases to `apps/api/tests/feedback.test.ts` (research R5): trainee writes status at version v (entry n+1); coach then writes the same field with `version: v` (stale) → two new entries, the first holding the coach's value and the second the trainee's, final value the trainee's; coach writes at v, then trainee writes with stale `version: v` → one entry, trainee's value final; coach writes a field the trainee did not touch with a stale version → one entry, coach's value; same three cases for `notes` and `performed.<columnId>` (R-18, FR-029)
- [X] T036 [P] [US4] Add merge cases to `apps/api/tests/save.test.ts` (FR-029a, FR-029b): a draft based on `editVersion` e saves with 200 after trainee feedback bumped `version`; trainee feedback on sets the draft did not change is kept; where the draft changed a field the trainee changed after the draft's `version`, two entries are appended (draft as sent, then merged) and the trainee's value is final; feedback on a set the draft deleted is gone and the earlier entry still has it; a non-feedback change since `editVersion` e still gives 409; a coach saving `feedbackable: true` on a column is recorded in history (FR-008a)
- [X] T037 [P] [US4] Write `apps/web/tests/setStatus.test.tsx`: the first column of every set table is "Status" with a select (Pending, Completed, Attempted) and no column controls; the set notes field appears only for Attempted and keeps its text when toggled away and back; in viewing mode a status change calls the feedback hook once for OWNER, FULL and TRAINEE and the select is read-only for VIEW_COPY; for TRAINEE, performed inputs appear only in feedbackable columns next to the read-only prescribed value; in editing mode the status change dispatches to the draft instead of calling the hook; the column dialog has a "Feedbackable" checkbox

### Implementation

- [X] T038 [US4] Implement feedback bookkeeping helpers in `apps/api/src/modules/programs/service.ts` per research R5: `feedbackFields(set)` lists `status`, `notes`, `performed.<columnId>`; `metaFor(set, field)` reads `feedbackMeta[field] = { version, byTrainee }`; `stamp(set, field, version, byTrainee)` writes it. Keep `feedbackMeta` out of `loadContent` results and snapshots
- [X] T039 [US4] Implement `writeFeedback(userId, programId, setId, input)` in `apps/api/src/modules/programs/service.ts` per [contracts/api.md](./contracts/api.md): in one transaction lock the program row, `getProgramAccess` + `requireRole(CAN_FEEDBACK)`; find the set in this program or 404; for TRAINEE refuse (403 "You can only record results in feedbackable columns.") any `performed` key whose column is not feedbackable; validate performed values with `cellError(type, { value, source: "manual" })` and unknown columns (400); refuse notes unless the resulting status is `ATTEMPTED`; for each changed field, if the caller is not TRAINEE and `metaFor(field).byTrainee` and `metaFor(field).version > input.version`, first write and record the caller's value (one entry), then restore the trainee's value and record it (second entry); otherwise write and record once; stamp each written field with the new `version` and `byTrainee = role === "TRAINEE"`; increment `version` only (not `editVersion`); entries use the program's `ownerId`; return the content. Route `PATCH /programs/:id/sets/:setId/feedback` in `apps/api/src/modules/programs/routes.ts` parsing `feedbackInput`
- [X] T040 [US4] Implement the save merge in `saveContent` in `apps/api/src/modules/programs/service.ts` (FR-029a): before writing, load the stored sets with `feedbackMeta`; for each draft set whose id exists in storage, and each feedback field whose stored `metaFor(field).version` is greater than the draft's `version` (send `version` along with `baseVersion` in `saveProgramInput`, added in `packages/shared/src/schemas/content.ts`), take the stored value; if any such field had a trainee change and the draft's value differs, first write the draft as sent and append its entry, then write the merged program and append a second entry; otherwise write the merged program and append one entry; carry `feedbackMeta` of kept sets into `writeTree`; drop `performed` keys of deleted columns. Increment `version` and `editVersion`
- [X] T041 [P] [US4] Add `useFeedback(programId)` to `apps/web/src/api/programs.ts`: `PATCH …/sets/:setId/feedback` with `{ version: current.version, ...change }`, optimistic update of `["program", id]`, rollback and `friendlyMessage(error, "save the set result")` toast on error, `setQueryData` with the response on success
- [X] T042 [P] [US4] Create `apps/web/src/components/SetStatusCell.tsx`: a `NativeSelect` labelled "Status, <exercise>, set <n>" with Pending, Completed, Attempted; when `ATTEMPTED`, a `Textarea` labelled "Set notes, <exercise>, set <n>" with a 500-character limit and counter, saved on blur in viewing mode; read-only text when the caller cannot give feedback; props: `set`, `onChange(change)` and `readOnly`
- [X] T043 [US4] Update `apps/web/src/components/SetTable.tsx`: render `SetStatusCell` as the first column of every set table in every mode (header "Status"), before the set number; in viewing mode with role OWNER, FULL or TRAINEE call `useFeedback`; in editing mode dispatch `setFeedback` to the draft; for feedbackable columns render the prescribed value plus a performed input (viewing mode: OWNER, FULL, TRAINEE; editing mode: through the draft), labelled "<column> performed, <exercise>, set <n>", validated with the column rule; non-feedbackable performed values stay hidden
- [X] T044 [US4] Add draft actions to `apps/web/src/lib/draftReducer.ts`: `setFeedback` (`ExerciseAt & { set, change: { status?, notes?, performed? } }`) and `setFeedbackable` (`BlockAt & { columnId, feedbackable }`); `removeColumn` also drops that column's `performed` keys; wire the role and dispatch through `apps/web/src/components/editing.ts` and `apps/web/src/components/BlockCard.tsx` so `SetTable` knows the role in viewing mode
- [X] T045 [US4] Add a "Feedbackable" checkbox (T001) to `apps/web/src/components/ColumnDialog.tsx` with the hint "Trainees can record what they performed in this column."; `BlockColumns.tsx` marks feedbackable column headers with a small "feedback" badge

**Checkpoint**: T034–T037 pass; quickstart scenarios 7–14 work by hand.

---

## Phase 6: User Story 3 - Duplicate weeks, days and blocks (Priority: P3)

**Goal**: In editing mode, duplicate a week, day or block right after the original, with new ids and reset feedback.

**Independent Test**: [quickstart.md](./quickstart.md) scenarios 15–17.

### Tests

- [X] T046 [P] [US3] Write `apps/web/tests/duplication.test.tsx` against `draftReducer` and the rendered program: `duplicateWeek`, `duplicateDay`, `duplicateBlock` insert the copy at index + 1; every nested id differs from the original's (weeks, days, blocks, column `clientId`s, exercises, sets); set values and performed keys point at the new column ids; values and `source` markings are equal; every copied set has `status: "PENDING"`, `notes: ""`, `performed: {}`; feedbackable flags are copied; in weekday labeling the copied day takes the next free weekday and the action is refused when none is free (Sunday original or full week), with the button disabled and described "This week has no free weekday after this day."; Discard drops the copies; duplicate buttons are absent in viewing mode and for VIEW_COPY and TRAINEE
- [X] T047 [P] [US3] Add to `apps/api/tests/save.test.ts`: a save containing a duplicated week (new ids) is stored with one history entry and the original week is unchanged

### Implementation

- [X] T048 [US3] Add to `apps/web/src/lib/draftReducer.ts` a `cloneBlock(block)` helper (new `id`, new `clientId` per column with a map old → new, new exercise and set ids, values and performed re-keyed through the map, feedback reset) and `cloneDay`/`cloneWeek` built on it, plus actions `duplicateWeek { week }`, `duplicateDay { week, day }`, `duplicateBlock { week, day, block }` inserting at index + 1; `nextFreeWeekday(week, day)` returns the first weekday after the original's not used in that week, or null (then the action returns the state unchanged)
- [X] T049 [P] [US3] Add a "Duplicate week" button to `apps/web/src/components/WeekView.tsx` next to "Remove week", aria-label `Duplicate ${title}`, editing mode only
- [X] T050 [P] [US3] Add a "Duplicate day" button to `apps/web/src/components/DayCard.tsx` next to "Remove day", aria-label `Duplicate ${label}`, editing mode only, disabled with the T046 description when `nextFreeWeekday` returns null in weekday labeling
- [X] T051 [P] [US3] Add a "Duplicate block" button to `apps/web/src/components/BlockCard.tsx` next to "Delete block", aria-label `Duplicate block ${block.title}`, editing mode only

**Checkpoint**: T046–T047 pass; quickstart scenarios 15–17 work by hand.

---

## Phase 7: Polish & Cross-Cutting

- [X] T052 [P] Add messages for the new actions to `apps/web/src/lib/errorMessages.ts` ("share the program", "revoke the share", "copy the program", "save the set result"), with 403 → "You do not have permission to do that." and 404 → "You no longer have access to this program."
- [X] T053 [P] Update `README.md` (or the docs that describe the app's features, if any) with sharing levels, tabs, duplication and set status, and the upgrade note from [quickstart.md](./quickstart.md) Prerequisites
- [ ] T054 Run every scenario of [quickstart.md](./quickstart.md) by hand in Compose, including `history/verify` after each, and fix what fails
- [ ] T055 Run the full test suite, `pnpm -r typecheck` and the linter through `docker/docker-compose.yml`; confirm the conversion step reports a count once and `0` on restart

---

## Dependencies & Execution Order

```text
Setup → Foundational → US1 → US2
                    ├──→ US4 (needs US1 for the TRAINEE role in tests)
                    └──→ US3
            US1 + US2 + US4 + US3 → Polish
```

- **Foundational** blocks everything. T003 follows T002; T009 follows T005–T007; T011 follows T002; T012 follows T009 and T011; T013 follows T006.
- **US1** is the MVP. T020 precedes T021, T023 and T024; T024 precedes T025; T026 precedes T027 and T028.
- **US2** needs US1 (coached and shared programs must exist).
- **US4** needs US1 for trainee-role tests; its owner-only parts work without it. T038 → T039 → T040 (same file, in order).
- **US3** needs only Foundational. It can run in parallel with US1.
- Same-file sequences: `programs/service.ts` T009 → T012 → T020 → T021 → T022 → T032 → T038 → T039 → T040; `draftReducer.ts` T013 → T044 → T048; `SetTable.tsx` T043 only; `ProgramDetail.tsx` T013 → T028; `save.test.ts` T010 → T036 → T047.

## Parallel Examples

- **Foundational**: T004 and T008 together after T003 and T006; T001 at any time.
- **US1**: tests T014–T019 together; T023 alongside T026 once T020 is done.
- **US2**: T030 and T031 together.
- **US4**: tests T034–T037 together (T035 extends T034's file, so write them in one pass); T041 and T042 together.
- **US3**: T046 and T047 together; T049, T050, T051 together after T048.

## Implementation Strategy

1. **MVP**: Phases 1–3. Stop, run the tests and quickstart scenarios 1–6 and 18–22, and confirm every level does exactly what it allows.
2. Add US2 (tabs), then US4 (set completion, the R-18 work), validating at each checkpoint.
3. Add US3 (duplication); it is independent and can be pulled earlier.
4. Finish with Phase 7.

Migration `0004` ships whole in Phase 2, so the MVP already holds the columns US4 and US3 use.
