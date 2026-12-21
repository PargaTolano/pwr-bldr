# Data Model: Progress Dashboard, Trainee List and App-Wide Sidenav

One stored change; everything else is derived on request. Units in storage stay kg, m, s, W
(feature 004).

## Stored

### ExerciseSet (changed)

| Field | Type | Rule |
|---|---|---|
| `performedAt` | `DateTime?` (`timestamptz(3)`) | New. Null while Pending. Set by the API, never by the client (research R1). |

Index: `@@index([blockExerciseId, performedAt])` for the per-exercise, per-window reads.

**State transitions** (on both write paths: feedback and owner editing)

| From → To | `performedAt` |
|---|---|
| Pending → Completed or Attempted | set to the transaction's time |
| Completed ↔ Attempted | unchanged |
| Completed or Attempted → Pending | null |
| new set saved as Completed or Attempted | set to the transaction's time |
| copy of a program (sets reset to Pending) | null |

Not in history snapshots (research R2). Migration `0006_performed_at` adds the column and index;
`prisma/backfillPerformedAt.ts` fills existing Completed and Attempted sets from history
(research R3) and is idempotent.

No other table changes: no handle, picture, workspace or analytics table.

## Derived (API, per request)

### PerformedSet (input to calculation)

Built from in-scope sets with status Completed or Attempted and a non-null `performedAt`.

| Field | Source |
|---|---|
| `programId`, `exerciseId` | set → block exercise → block → day → week → program |
| `status` | `COMPLETED` or `ATTEMPTED` |
| `performedAt` | stored |
| `reps`, `weightKg`, `distanceM`, `timeS`, `powerW`, `rpe` | performed value per column type; on Completed only, the planned cell's value when performed is empty (FR-008) |
| `prescribedRpe` | planned value of the block's RPE column |

**Scope** (research R6): own dashboard = owned programs without an active TRAINEE share, plus
programs with the viewer's active TRAINEE share; coach view = the coach's programs with an active
TRAINEE share to that trainee. Programs with `deletedAt` set are excluded.

### Window

| Field | Rule |
|---|---|
| `from`, `to` | local dates, `from` < `to` (FR-012); inclusive |
| `all` | true for the All range: `from` becomes the first performed date in scope |
| `timeZone` | IANA name from the browser (research R5) |
| `granularity` | `day`, `week` (Monday–Sunday), `month` |
| previous window | same length, ending the day before `from`; none for All |

### Period

| Field | Rule |
|---|---|
| `start` | local date of the period's first day |
| `partial` | true when the period contains `to` and `to` is before its last day |
| `sessions` | distinct local days with a performed set |
| `completed`, `attempted` | counts |
| `e1rm` | max per-set estimated 1RM (1–20 reps, weight > 0), or null |
| `volumeKg` | Σ reps × weight, or null if no set has both |
| `topSet` | `{ weightKg, reps }` of the heaviest set (ties: more reps), or null |
| `totalReps`, `distanceM`, `timeS` | sums, or null |
| `powerW` | mean of sets with power, or null |
| `rpe`, `prescribedRpe` | means over sets having both, or null |
| `volumeChange` | % against the previous period, null if either is null or zero |

Every period in the window is returned, including empty ones (all values null, counts 0), so
charts leave gaps (FR-026).

### Summary

| Field | Rule |
|---|---|
| `sessions`, `completed`, `performed` | over the window; `performed` = completed + attempted |
| `e1rm`, `e1rmChange` | best period value in the window; change = last − first period with data |
| `volumeKg`, `volumeChange` | window total; % against previous window |
| `completionRate`, `completionChange` | % and points against previous window |
| `rpe`, `prescribedRpe` | means over sets having both |

### ExerciseOption

`{ exerciseId, name, metrics[] }` for each exercise with at least one performed set in scope
(FR-009); `metrics` follow the columns seen for it (research R9).

### TraineeSummary (coach)

| Field | Rule |
|---|---|
| `userId`, `email`, `handle` | handle derived from email (research R8) |
| `deleted` | trainee account logically deleted (R-13) |
| `programs` | names of the coach's programs coached for this trainee |
| `lastSessionAt` | latest `performedAt` in those programs, or null |
| `trainedThisWeek` | a performed set from the Monday of `today`'s week through `today` |
| `inactive` | no performed set in the last 14 days (includes never) |
| `completionRate` | last 28 days including `today`, Completed ÷ (Completed + Attempted); null when inactive |

List order: `lastSessionAt` descending, nulls last; ties by handle.

## Validation (shared Zod schemas, `packages/shared/src/schemas/progress.ts`)

- `exerciseId`, `traineeId`: uuid.
- `from`, `to`, `today`: `YYYY-MM-DD`; `from` < `to` → else 400 with field error on `from`
  ("From must be before To").
- `granularity`: `day | week | month`.
- `timeZone`: a name accepted by `Intl.DateTimeFormat`; else 400.
- Window length at most 10 years, so a request cannot ask for unbounded daily periods.
