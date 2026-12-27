# Data Model: Hub, Program Visibility and Public Profiles

Migration `0008_hub_profiles`. It is additive except for one `DROP NOT NULL`, and independent of
`0007` (account feature). Reasons are in [research.md](research.md).

Migration `0009_history_program_id` only creates `UpgradeStep`. `prisma/rehashHistory.ts` then changes
the data (R18).

## Changed tables

### Program

| Field | Type | Notes |
|---|---|---|
| `visibility` | enum `ProgramVisibility` (`PRIVATE`, `PUBLIC`), default `PRIVATE` | FR-001 |
| `description` | text, default `""` | at most 160 characters, trimmed |
| `copiedByOther` | boolean, default false | set by a copy made by a non-owner (R4) |
| `planHash` | char(64), nullable | set while public, null while private (R5) |

- Partial unique index `Program_published_plan_key` on `(ownerId, planHash)` where `visibility =
  'PUBLIC' AND deletedAt IS NULL`.
- Index on `(visibility, deletedAt)`; index on `copiedFromId`.
- Check constraint: `visibility = 'PUBLIC'` requires `planHash`.

### ProgramOneRepMax

`value` becomes nullable: the lift is listed without a 1RM (R3).

### ProgramShare

| Field | Type | Notes |
|---|---|---|
| `endReason` | enum `CoachingEndReason`, nullable | only on ended `TRAINEE` links |
| `noticeDismissedAt` | timestamp, nullable | the new owner dismissed the notice |

### ProgramHistory

No column changes. `hash` is now the SHA-256 of `programId`, `snapshot`, `ownerId` and `prevHash`, and
stays unique. `hash` and `prevHash` of existing entries are recalculated once (R18).

## New tables

### UpgradeStep

`name` (primary key), `completedAt`. One row for each data step that must run only once:
`rehash-history`.

### ProgramTag

`programId`, `key` (primary key together), `name` (1 to 24 characters), `position` (0 to 4, unique per
program). Index on `key`.

### ProgramRating

`programId`, `userId` (primary key together), `stars` (check 1 to 5), `createdAt`, `updatedAt`.
Removing a rating deletes the row; R-10 covers accounts and programs only.

### CoachReview

`coachId`, `traineeId` (primary key together), `stars` (check 1 to 5), `text` (default `""`, at most
500), `programId`, `createdAt`, `updatedAt`. Check: coach and trainee differ.

### CoachingRequest

`id`, `coachId`, `requesterId`, `status` enum (`PENDING`, `ACCEPTED`, `DECLINED`, `CANCELLED`),
`createdAt`, `resolvedAt`. Partial unique index on `(coachId, requesterId)` where `PENDING`. Index on
`(coachId, status)`. Check: the two users differ.

## Backfill in the migration

1. Every program: `PRIVATE`, no description, no hash (defaults).
2. `copiedByOther = true` for copies whose first history owner differs from their source's first
   history owner and that never had a `TRAINEE` share.
3. Ended `TRAINEE` links: `endReason = 'COACH_ENDED'`, `noticeDismissedAt = revokedAt`.

No history entry is added, because defaults stay out of snapshots (R7).

## Access

| Role | How | View | Edit | Log results | Copy | Rate | Sees stats |
|---|---|---|---|---|---|---|---|
| OWNER | `ownerId` | full | yes | yes | yes | no | yes |
| FULL | active share | full | yes, not visibility | yes | if public | if public | if public |
| VIEW_COPY | active share | full | no | no | if public | if public | if public |
| TRAINEE | active share | full | no | feedbackable | no (always private) | no | no |
| FORMER_COACH | ended link, `TRAINEE_DELETED` | full | no | no | no | no | no |
| VISITOR | program is public | plan only | no | no | yes | yes | yes |

"Full" is what that role sees today. Anyone else gets 404.

## Rules

| Rule | Where |
|---|---|
| Only the owner sends `visibility` | service, 403 |
| No public coached copy while its `TRAINEE` link is active | service, 409 `COACHING_ACTIVE` |
| Two identical public programs per owner | index, 409 `ALREADY_PUBLISHED` |
| Tags: at most 5, 1 to 24 characters, no comma, keys unique | shared schema and primary key |
| Description at most 160 | shared schema |
| Percentage without weight allowed only for lifts listed with a null 1RM | `weightIssues` |
| Rating: public, not the owner, 1 to 5 | service and check |
| Review: 28 days or more coached, one per pair | service and primary key |
| Request: setting on, not self, not already coached, one pending | service and index |

## State transitions

**Visibility**: `PRIVATE → PUBLIC` sets the hash. `PUBLIC → PRIVATE` clears it and keeps ratings. A
save while public recalculates it.

**Coaching link**: active → ended with a reason. In the same transaction the copy's owner becomes the
trainee, both versions increase and a history entry is added. The copy stays private.

| Reason | Coach afterwards | Notice to the trainee |
|---|---|---|
| `COACH_ENDED`, `TRAINEE_ENDED`, `COACH_DELETED` | no access | until dismissed |
| `TRAINEE_DELETED` | read only while the trainee is deleted | none |

**Request**: `PENDING → ACCEPTED | DECLINED | CANCELLED`, final. A new trainee share between the two
people turns a pending request into `ACCEPTED`.

## Derived values

- **Copies**: programs with `copiedFromId = id` and `copiedByOther`, deleted ones included.
- **Average**: mean of `stars`, one decimal. Null without ratings.
- **Days per week**: highest number of `TRAINING` days in one week, 0 without weeks.
- **Active trainees**: distinct recipients, not deleted, of active `TRAINEE` links on the coach's not
  deleted programs.
- **Time coached**: union of the link intervals (R14). Shown in weeks under 2 months, months under a
  year, then years, rounded down.
