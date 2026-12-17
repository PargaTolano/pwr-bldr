# Research: Program Sharing, List Tabs, Duplication and Set Completion

Each decision lists what was chosen, why, and what was rejected. Section numbers are referenced
from [plan.md](./plan.md), [data-model.md](./data-model.md) and [contracts/api.md](./contracts/api.md).

## R1. One table for shares and coaching links

- **Decision**: one `ProgramShare` table with a `ShareLevel` enum (`FULL`, `VIEW_COPY`,
  `TRAINEE`). A share of level `TRAINEE` **is** the coaching link: it sits on the coached copy,
  its recipient is the trainee, and the coach is the copy's owner. The copy's new
  `Program.copiedFromId` is the program the link concerns (R-15). Shares are never deleted:
  `revokedAt` marks the end (R-10), and a partial unique index allows one active share per
  program and recipient.
- **Rationale**: R-06 asks for exactly three levels in a DB enum, and every trainee share is
  also a coaching link. Two tables would hold the same pair of users and could drift apart.
- **Alternatives**: a separate `CoachingLink` table (duplicate data, two writes per share);
  `Program.traineeId` (cannot keep ended links or the level enum).

## R2. One access check for every program route

- **Decision**: `apps/api/src/lib/access/programAccess.ts` resolves a user's role on a program:
  `OWNER`, `FULL`, `VIEW_COPY`, `TRAINEE`, or none (→ 404, so a program's existence is not
  revealed). Every program, feedback, share, copy and history route asks it, and each action
  lists the roles it allows:

  | Action | OWNER | FULL | VIEW_COPY | TRAINEE |
  |---|---|---|---|---|
  | View content | ✓ | ✓ | ✓ | ✓ |
  | Save content (editing mode) | ✓ | ✓ | | |
  | Feedback: status, set notes | ✓ | ✓ | | ✓ |
  | Feedback: performed values | ✓ | ✓ | | ✓ (feedbackable columns only) |
  | Copy to my programs | ✓ | ✓ | ✓ | |
  | Share, revoke, list shares, delete | ✓ | | | |
  | History list and verify | ✓ | | | |

  A role that can see the program but not do the action gets 403.
- **Rationale**: FR-012 and SC-002 need the rule in one place that tests can cover per role.
  `lib` holds code used outside one module's routes/service/schema, so module folders keep
  exactly their three files.
- **Alternatives**: checks inside each service function (easy to miss one); Express middleware
  per route (cannot see the body, for example which columns a trainee writes).

## R3. Two versions: one for editing drafts, one for everything

- **Decision**: `Program.version` stays and is bumped by every write. A new
  `Program.editVersion` is bumped by everything **except** feedback (status, set notes,
  performed values written outside editing mode). An editing save sends `baseVersion`, which is
  now compared with `editVersion`. The response carries both.
- **Rationale**: FR-029a: feedback must not make a draft conflict; FR-029b: any other change
  still must. Ownership transfer bumps `editVersion`, but the former coach is refused earlier
  anyway because access is gone.
- **Alternatives**: a history entry "kind" and a scan of entries since the base (slower, and
  history is append-only data, not control flow); locking feedback while someone edits
  (clarification answered "merge").

## R4. Feedback written outside editing mode

- **Decision**: `PATCH /api/programs/:id/sets/:setId/feedback` with any of `status`, `notes`,
  `performed: { [columnId]: number | null }` and the `version` the client last loaded. It locks
  the program row (`FOR UPDATE`, as saves already do), writes the set, bumps `version` only, and
  appends one history entry. The client updates its cached program from the response.
- **Rationale**: FR-026 asks for an immediate save without a draft, SC-006 for two clicks. A
  per-set route keeps requests small and lets the access check see exactly which fields a
  trainee writes.
- **Alternatives**: sending the whole program (a trainee would send content they may not
  change, and the server would need a field-by-field diff to refuse it); a batched feedback
  queue (no requirement for it).

## R5. Coach first, trainee second (R-18, FR-029, FR-029a)

- **Decision**: each set keeps `feedbackMeta`: for each feedback field (`status`, `notes`,
  `performed.<columnId>`), the program `version` that last changed it and whether a trainee made
  that change. "At the same time" means a request based on a `version` older than the field's
  last change.
  - Trainee writes on top of a coach change they had not seen: applied normally. The trainee's
    value is final and its entry comes second.
  - Coach (owner or full) writes on top of a trainee change they had not seen: the server
    appends the coach's value as one entry, then restores the trainee's value as a second entry.
  - An editing save (FR-029a) lists the feedback fields the draft changed (`feedbackChanges`).
    Unlisted fields keep their stored value: the server cannot tell an unchanged stale value
    from a deliberate one, so the browser says which fields it changed. A listed field that a
    trainee changed after the draft's `version` follows the two-entry rule: first the draft's
    value, then the trainee's. Otherwise the save is one entry of the merged program.
  - Sets the draft deleted lose their feedback with them. Earlier entries keep it.

  `feedbackMeta` is bookkeeping. It is not part of the history snapshot or the API.
- **Rationale**: R-18 is immutable: the trainee's value must be final, and both changes must
  be in history in coach-then-trainee order. Serialising requests alone is not enough, because
  the order of arrival would decide the final value.
- **Alternatives**: last write wins (breaks R-18); a timestamp window (clocks and network delay
  make it untestable).

## R6. Performed values

- **Decision**: `ExerciseSet.performed` is a jsonb map from column id to a number. The column's
  type rules apply (`cellError` with a `manual` cell), so performed RPE is 1–10 in 0.5 steps and
  performed reps are whole numbers. Performed values are always typed: no weight/%1RM linking
  and no RPE calculation. A value is kept when its column stops being feedbackable (hidden and
  read-only) and dropped when its column is deleted.
- **Rationale**: FR-008b keeps prescribed values untouched. The calculations in 002 describe a
  prescription; recording what happened does not need them. This was the open planning detail
  from the clarification session.
- **Alternatives**: computing performed weight from performed %1RM (nobody records a
  percentage after lifting); overwriting the prescribed value (rejected by FR-008b).

## R7. Copies: coached copy and "Copy to my programs"

- **Decision**: one server function, `copyProgram(tx, sourceId, newOwnerId)`, loads the source,
  gives every week, day, block, column, exercise and set a new id (remapping set values and
  performed values to the new column ids), resets feedback (Pending, empty notes, no performed
  values, empty `feedbackMeta`), keeps feedbackable flags and 1RMs, sets `copiedFromId`, and
  appends the copy's first history entry with the new owner. A coached copy is owned by the
  sharer; a view-and-copy copy by the copier.
- **Rationale**: FR-006, FR-007, FR-019 and the edge case on copied feedback. Column ids are
  primary keys, so they cannot be reused across programs.
- **Alternatives**: copy-on-write sharing of rows (breaks R-02's independence).

## R8. Duplication in the draft

- **Decision**: three draft actions in `apps/web/src/lib/draftReducer.ts`: `duplicateWeek`,
  `duplicateDay`, `duplicateBlock`. One deep-clone helper gives new ids to every nested item,
  remaps column ids in values and performed values, and resets feedback (same rule as R7). A
  duplicated weekday day takes the next free weekday after the original; when none is free, the
  action is refused and the button is disabled with the reason as its tooltip and accessible
  description.
- **Rationale**: FR-020 makes duplication part of the draft, so Save already persists it with
  one history entry. 002 duplicates sets the same way.
- **Alternatives**: a server endpoint per duplication (would bypass the draft and Discard).

## R9. Exercise visibility in shared programs

- **Decision**: a user may view an exercise (details and uploaded images) when it is seeded,
  theirs, or used in a program they can open. Search and the picker stay seeded plus own. On
  save, an exercise passes if it is visible in search **or** already used in the stored program.
- **Rationale**: FR-011. Without the save rule, a full-permission recipient or a copier could
  not save a program holding the owner's custom exercise.
- **Alternatives**: making shared exercises searchable (FR-011 forbids it); copying the custom
  exercise into the recipient's catalog (duplicates data and images).

## R10. Program list and tabs

- **Decision**: `GET /api/programs` returns every program the user can open, each with a
  `relation` (`OWNED`, `COACHED`, `SHARED`), the share `level` when shared, and the coach and
  trainee emails. The browser filters by tab, so switching tabs needs no request. A program owned
  by the user with an active `TRAINEE` share is `COACHED`; any other owned program is `OWNED`;
  everything reached through an active share is `SHARED`.
- **Rationale**: FR-014 to FR-016. The list is small (one user's programs), and four requests
  for four tabs add nothing.
- **Alternatives**: `?tab=` on the server (more requests and more tests, no gain).

## R11. Ending coaching

- **Decision**: revoking a `TRAINEE` share runs one transaction (R-09): lock the program, set
  the share's `revokedAt`, set `Program.ownerId` to the trainee, bump `version` and
  `editVersion`, and append a history entry with the same content and the trainee as owner.
  The hash changes because the owner is part of it, and earlier entries stay. The new owner's
  feedback roles are simply owner rights (R-03).
- **Rationale**: FR-013a, SC-009. Updating the owner and the share in one transaction means no
  moment has two owners or none.
- **Alternatives**: copying the program to the trainee (loses history continuity and leaves the
  coach holding a copy).

## R12. Recipient lookup by email

- **Decision**: the email is normalised like registration (trimmed, lower-case). An unknown,
  logically deleted or own address gives a 400 on `email`: "No active account uses this email."
  or "You cannot share a program with yourself."
- **Rationale**: FR-003. Telling the owner that an address has no account is needed to fix a
  typo. Sharing is only possible for a logged-in owner, so the lookup cannot be run
  anonymously.
- **Alternatives**: always answering "shared" (the owner could not tell a typo from success).

## R13. Converting stored programs

- **Decision**: migration `0004_sharing_feedback` adds the new columns with defaults (status
  `PENDING`, empty notes and performed values, columns not feedbackable, `editVersion = version`).
  The snapshot shape gains these fields, so the existing idempotent conversion step
  (`appendConversionEntries`, run by `prisma/convertHistory.ts` in Compose) appends one entry per
  program, and old entries stay untouched (R-08).
- **Rationale**: same approach as 002 research R3. Stored programs would otherwise not match
  their latest history entry.
- **Alternatives**: no conversion entry (stored state and history would disagree).

## R14. Who made a history entry

- **Decision**: not recorded in this iteration. Entries keep `ownerId` (the program's owner, as
  R-08 requires). R-18 ordering is still testable from the entries' sequence and content.
- **Rationale**: the spec does not ask for an author, and the constitution forbids features "just
  in case".
- **Alternatives**: an `authorId` outside the hash (useful later for an audit view; needs a spec
  change first).
