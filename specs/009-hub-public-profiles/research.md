# Research: Hub, Program Visibility and Public Profiles

Decisions behind [plan.md](plan.md). "Account feature" is the parallel auth branch (008).

## R1. Visitor access is a new role, not a share

- **Decision**: Add `VISITOR` and `FORMER_COACH` to `ProgramRole`. `getProgramAccess` resolves, in
  order: owner, active share, former coach, visitor (program is public), else 404. Copying is no
  longer a role list but a function: `canCopy = role is OWNER or program is PUBLIC`.
- **Rationale**: Every route already goes through `getProgramAccess` and `requireRole`, so edit,
  feedback, share, history and delete routes refuse the new roles without being touched.
- **Alternatives**: Public programs through a separate route (two loaders to keep safe); creating a
  `VIEW_COPY` share per visitor (rows for every view, and it would show training data).

## R2. What a visitor receives

- **Decision**: One pure function, `toPlan(content)` in `apps/api/src/lib/access/planView.ts`,
  applied in `getProgram` for `VISITOR`:
  - sets: status `PENDING`, `performed {}`, `notes ""`, `failureReason ""`;
  - every cell with `source: "computed"` gets `value: null`. `computeRow` derives weight,
    percentage and RPE only when a 1RM exists, so "computed" is exactly "calculated from a 1RM";
  - 1RMs: `value`, `sourceWeight`, `sourceReps` null, exercise kept;
  - `updatedAt` is replaced by `createdAt` and `version` by `editVersion`. Both change each time the
    owner logs a set, so they would reveal when the owner trains.
- **Rationale**: FR-007 forbids sending the data at all. One function is used for the response, for
  copies (R4) and for identity (R5), so the three cannot drift apart.
- **Alternatives**: Omitting fields in the web only (rejected by FR-007); a different response type
  (every program component would need two shapes).
- **Known limit**: A weight and an RPE both typed by the author allow a rough guess of the 1RM. The
  source spec says typed values are shown.

## R3. Empty 1RMs are stored as null

- **Decision**: `ProgramOneRepMax.value` becomes nullable, and so does `oneRepMaxSchema.value`.
  Copies by other users keep the rows with null values. `weightIssues` skips a set when its exercise
  has a listed 1RM with a null value, the set has a percentage, and the block has a weight column.
- **Rationale**: Today a set with a percentage and no weight blocks every save ("Set a 1RM for this
  exercise."), so a copier could not rename the copy before entering every 1RM. A null row marks
  exactly the lifts this applies to, and the mark is inherited by copies of the copy (FR-030).
- **Alternatives**: No rows (every save blocked, or the rule dropped for everyone); a flag on the
  program (not inherited, and not per lift).
- **Effect**: `applyCalculations`, the calculation preview, rounded RPE and the 1RM panel must treat
  null as "not set". The panel already shows "not set" for lifts without a 1RM.

## R4. Copy modes and counting

- **Decision**: `copyProgram` takes a mode: `own` (keeps 1RMs), `other` (source passed through
  `toPlan`, tags and description kept) and `coaching` (as today). `Program.copiedByOther` is set only
  by `other`. The count is the number of programs with `copiedFromId = id` and `copiedByOther`.
- **Rationale**: `copiedFromId` alone cannot tell copies from coached copies, and comparing owners
  later is wrong because coached copies change owner when coaching ends.
- **Backfill**: Existing rows are marked when the first history entry of the copy has another owner
  than the first entry of the source and the copy never had a `TRAINEE` share.
- **Alternatives**: A counter column (drifts, needs locking the source on each copy).
- Tags and description are also kept by `own` and `coaching` copies.

## R5. Duplicate publishing (R-17)

- **Decision**: `planHash(content, ownerId)` in `lib/hash/planHash.ts` is the SHA-256 of the canonical
  JSON of `toPlan` without ids, 1RMs, tags, description, visibility or dates, with cells keyed by
  column position. It is stored in `Program.planHash` whenever a save leaves the program public and
  is null while private. A partial unique index on `(ownerId, planHash)` where the program is public
  and not deleted enforces it.
- **Rationale**: Copies and duplicates get new ids, so ids must not count. The index also covers two
  simultaneous saves. Hashing the plan means logging a set does not make a program "different".
- **Error**: 409 with code `ALREADY_PUBLISHED`. `saveContent` maps every P2002 to "duplicate
  identifiers" today, so it must look at the violated index.

## R6. Conflict codes

- **Decision**: `HttpError` and the error body gain an optional `code`: `PROGRAM_CHANGED`,
  `ALREADY_PUBLISHED`, `COACHING_ACTIVE`, `COACHING_ENDED`, `REQUEST_PENDING`,
  `REQUEST_RESOLVED`.
- **Rationale**: The program page opens "Program changed elsewhere" on any 409 today, which would
  offer to discard the draft when publishing is refused.
- **Alternatives**: Matching message text (fragile); 400 for all (the constitution maps conflicts to
  409).

## R7. Visibility, tags and description are saved with the program

- **Decision**: `PUT /programs/:id/content` accepts optional `visibility` beside `program`, and
  optional `description` and `tags` inside it. Missing means unchanged. Visibility from a user who
  is not the owner is 403 if present at all. All three enter the history snapshot, but only when
  they differ from the default (private, no description, no tags).
- **Rationale**: "Applied with Save changes" (FR-002) needs one transaction. Leaving defaults out of
  the snapshot means `convertHistory` finds nothing to convert, so the upgrade adds no history
  entries and does not interrupt open editing sessions.
- **Alternatives**: A `PATCH /visibility` route (two requests for one button, half-applied saves).

## R8. End of coaching

- **Decision**: `ProgramShare` gains `endReason` (`COACH_ENDED`, `TRAINEE_ENDED`, `COACH_DELETED`,
  `TRAINEE_DELETED`) and `noticeDismissedAt`. `endCoaching(tx, share, reason)` stays the only place
  that transfers a copy. A new `endCoachingForDeletedAccount(tx, userId)` ends every link of an
  account, as coach and as trainee; the account feature calls it when it deletes an account.
- `FORMER_COACH` is the `sharedById` of a link with reason `TRAINEE_DELETED` whose trainee is still
  deleted. It can only view, through the same loader as today, and the copy stays in the coach's
  program list, trainee list and coach view.
- **Notice**: shown to the owner when their latest link on that program ended and is not dismissed.
  Existing ended links are backfilled as `COACH_ENDED` and dismissed, so no old notices appear.
- **Rationale**: The link already records coach, trainee, program and dates, and is never deleted.
- **Alternatives**: Keeping the share active for deleted trainees (contradicts R-09: ownership must
  move); a table for notices.

## R9. Hub query

- **Decision**: One parameterised SQL query (Prisma `$queryRaw`) over public, not deleted programs
  with grouped sub-queries for copies and ratings, `ILIKE` on the name with escaped wildcards, tags
  by `HAVING COUNT = n`, and `LIMIT 8 OFFSET n`. Weeks and training days are read for the 8 results.
  Order ends with the program id so it is stable.
- **Rationale**: Prisma cannot order by an average. 1,000 programs (SC-004) need no cached counters;
  indexes on visibility, `copiedFromId` and the tag key are enough.
- **No repeats**: results can shift between two "Load more" requests, so the web drops ids it
  already shows (FR-048 edge case).
- **Alternatives**: Keyset pagination (the order values change too, and Name, Stars and Popularity
  each need their own key).

## R10. Hub state lives in the address

- **Decision**: `/hub?q=&tag=&tag=&sort=&by=`. TanStack Query keeps the loaded groups by that key.
- **Rationale**: Back from a program restores search, tags and order (FR-047), and the address can
  be shared. The profile links to `/hub?by=handle`.

## R11. Tags

- **Decision**: `ProgramTag(programId, key, name, position)`. `key` is the name trimmed, inner spaces
  collapsed and lower-cased, computed by one shared function. Suggestions group public programs'
  tags by key and show the most used spelling, names that start with the text first, at most 8.
- **Rationale**: Private tags are never read by the suggestion query (FR-020), so nothing about them
  can leak, not even that a similar tag exists.
- **Alternatives**: A shared `Tag` table (its unique key would reveal private tags on "Create").

## R12. Profiles, handles and the parallel branch

- **Decision**: Stories 1 to 6 read the author's handle through one API helper, `publicHandle(user)`,
  which uses `handleFromEmail` today and `User.handle` after the merge. Links to profiles and the
  `by` filter are built only after it, since email-derived handles are not unique.
- Migration `0008_hub_profiles` touches nothing that `0007` creates. It includes the review and
  request tables, which need only `User`, so this feature has a single migration. `prisma migrate
  deploy`, which the project uses, applies any migration not yet applied; a check in
  tasks.md confirms that `0007` applies on a database that already has `0008`.
- **Expected merge conflicts**: `schema.prisma` (`User`, `ProgramShare`), `Sidenav.tsx`,
  `RequireAuth.tsx`, `coaching/service.ts`, `routes.tsx`, constitution version line.

## R13. Address `/@handle`

- **Decision**: Route `/:handle` whose screen redirects to `/programs` unless the value starts with
  "@". React Router 7 has no partial dynamic segments, and static routes rank above it.
- **Return after login**: `RequireAuth` sends visitors to `/login?next=<path>`; `next` is accepted
  only when it starts with a single "/", to avoid open redirects.
- **To check**: Vite's development server reserves `/@vite`, `/@fs` and `/@id`. Handles such as `fs`
  must be tested, and handles with dots.

## R14. Reviews and time coached

- **Decision**: `CoachReview` keyed by coach and trainee. Time coached is the union of the intervals
  of all `TRAINEE` links between them (`createdAt` to `revokedAt` or now), in
  `lib/access/coachedTime.ts`. 28 days = 28 × 24 h. The program of the latest link is stored with the
  review when it is written or edited.
- **Rationale**: Works for ended coaching, overlapping links and gaps with data that already exists.

## R15. Coaching requests

- **Decision**: `CoachingRequest` with status and a partial unique index on `(coachId, requesterId)`
  where pending. Accepting runs the trainee share in the same transaction. The part of
  `shares/service.share` that creates a coached copy moves to `coaching/service` so both use it, and
  creating any trainee share resolves a pending request between the two people.
- Requests whose requester is deleted are left out by query.

## R16. Where code goes

- **Decision**: `hub` module: Hub list, tag suggestions, ratings. `programs`: visibility, tags,
  description, copying. `coaching`: ending coaching, reviews, requests. `users`: public profile.
- **Rationale**: These are the constitution's modules; no amendment needed.

## R17. Visual check

- **Decision**: A 009 suite beside the 007 one: `targets.009.json`, `accepted.009.json`,
  `seed009.ts`, `scenes009.ts`, `pnpm visual:009`, clock fixed to Dec 20, 2026. The totals drawn
  ("214 public programs", "1,284 copies") are seeded with SQL. Profile frames enter the suite with
  story 7.
- **Rationale**: FR-070 asks for the 007 procedure, and it already runs in Compose (R-01).
- **Loading blocks**: the shared block belongs to the account feature, so the Hub uses the existing
  "Loading…" text until the merge.

## R18. History hashes include the program's id

- **Decision**: `historyHash` covers `{ programId, content, ownerId, prevHash }`. The unique index on
  `hash` stays. `planHash` (R5) does not change: with an id, it would never find a duplicate.
- **Rationale**: Programs without weeks contain no ids of their own, so two with the same name and
  owner had the same first hash and the second one failed with a 500 (FR-013a).
- **Existing entries**: `rehashHistory()` in `history/service.ts`, run by `prisma/rehashHistory.ts`. In
  one transaction it locks `ProgramHistory` and, program by program, checks the history with the old
  formula and writes `hash` and `prevHash` in order of `sequence`, deleted programs included. If one
  history fails the check, everything is rolled back and it exits with an error that names the program and entry (FR-013b).
- **Once only**: the same transaction records the step in the new table `UpgradeStep`, and later
  starts skip it. Otherwise every start would check all histories, and could not tell an altered new
  entry from an old one.
- **Order**: after `migrate deploy` and before `convertHistory.ts`, which appends entries with the new
  formula. The old formula exists only inside this step.
- **Alternatives**: SQL in the migration (the hash needs the TypeScript canonical JSON code); a formula
  version on each entry (keeps two formulas for good; declined on 2026-12-27); uniqueness per program
  only (the id was preferred).
