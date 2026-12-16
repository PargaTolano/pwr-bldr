# Data Model: Program Builder Core

**Feature**: [spec.md](./spec.md) · **Research**: [research.md](./research.md)

Persistence is PostgreSQL via Prisma, with the schema in `prisma/schema.prisma`. All validation listed here is written once as Zod schemas in `packages/shared/src/schemas` and used in both the API and the web forms.

## Entity overview

```text
User 1──* Program 1──* Week 1──* Day 1──* Block 1──* Column
                │                            └──* Row *──1 Exercise
                ├──* ProgramOneRepMax *──1 Exercise
                └──* ProgramHistory
Session (session store table, managed by connect-pg-simple)
```

## User

| Field | Type | Rules |
|---|---|---|
| id | uuid | PK |
| email | string | Stored trimmed and lowercased. **Unique across all rows, deleted ones included** (R-14, FR-002). Must be a valid email address. |
| passwordHash | string | Argon2id hash. The plain password must be 8–128 characters (FR-003). |
| createdAt / updatedAt | timestamptz | |
| deletedAt | timestamptz? | Logical deletion (R-10). A deleted user can't log in. |

## Program

| Field | Type | Rules |
|---|---|---|
| id | uuid | PK |
| ownerId | uuid → User | Required. The only user who may read or edit it this iteration (FR-007). |
| name | string | 1–100 characters, trimmed. |
| unitSystem | enum `IMPERIAL` \| `METRIC` | Required (R-11). Weights display in lbs or kg. |
| dayLabeling | enum `NUMBERED` \| `WEEKDAYS` | Default `NUMBERED` (FR-012). |
| version | int | Starts at 1 and goes up by 1 on every Save. Used for stale-save detection (409). |
| createdAt | timestamptz | |
| updatedAt | timestamptz | Set on every Save; this is the list's "last update" (FR-010). |
| deletedAt | timestamptz? | Logical deletion (R-10, FR-036). Deleted programs are hidden from the list and detail. |
| traineeId / coachId | — | **Not added this iteration.** The list shows "—" (FR-009). They arrive in a later migration with coaching. |

## Week

| Field | Type | Rules |
|---|---|---|
| id | uuid | PK |
| programId | uuid → Program | Cascades with the content replace on Save. |
| position | int | 0-based and unique per program. Displayed as "Week {position+1}". After a removal, weeks are renumbered so positions stay contiguous. |

## Day

| Field | Type | Rules |
|---|---|---|
| id | uuid | PK |
| weekId | uuid → Week | |
| position | int | 0-based and unique per week. With `NUMBERED`, it's labeled "Day {position+1}" and numbering restarts each week. |
| type | enum `TRAINING` \| `REST` | A `REST` day has 0 blocks (FR-013). |
| weekday | enum `MON`…`SUN`? | Required when the program uses `WEEKDAYS`, otherwise null. **Strictly increases with position inside a week, with no repeats**, so a week has at most 7 days in this mode (FR-012). |

## Block

| Field | Type | Rules |
|---|---|---|
| id | uuid | PK |
| dayId | uuid → Day | The day must be `TRAINING`. |
| position | int | 0-based within the day. |
| title | string | Required, 1–100 characters, trimmed (FR-014). |
| description | string? | Optional, up to 1000 characters. |
| notes | string | Default "", up to 5000 characters. Shown under the table (FR-016). |

## Column

| Field | Type | Rules |
|---|---|---|
| id | uuid | PK |
| blockId | uuid → Block | |
| position | int | 0-based. Columns can be reordered (FR-018). |
| name | string | 1–50 characters. **Unique in the block, ignoring case** (FR-019). |
| type | enum `EXERCISE` \| `SETS` \| `REPS` \| `WEIGHT` \| `PERCENTAGE` \| `RPE` \| `RIR` | |
| boundPercentageColumnId | uuid → Column? | Only allowed when `type = WEIGHT`. It must point to the `PERCENTAGE` column of the same block (FR-030). If that column is removed, the binding is cleared and the last computed values are kept as manual ones (spec edge case). |

**Design constraints** (needed so calculations can't be ambiguous; see plan.md › Open design notes):
- Every block has **exactly one** `EXERCISE` column. It's created with the block and can be renamed but not removed or retyped.
- Each of the other types appears **at most once per block**. Computed weight then has exactly one percentage source, and computed RPE has exactly one weight and one reps source.

## Row

| Field | Type | Rules |
|---|---|---|
| id | uuid | PK |
| blockId | uuid → Block | |
| position | int | 0-based. |
| exerciseId | string → Exercise | **Required** (FR-020). **Unique per block** (FR-020b), enforced with a DB unique index on (blockId, exerciseId). |
| values | jsonb | A map from columnId to a cell. Rules below. |

**One row = one exercise**: every set of the row uses the same values (FR-020a).

**Cell rules** by column type (the `EXERCISE` column's value is `exerciseId`, not stored in `values`):

| Type | Stored cell | Validation |
|---|---|---|
| SETS | `{ value: int }` | Integer ≥ 1 (FR-025). |
| REPS | `{ value: int }` | Integer ≥ 1 (FR-025). |
| PERCENTAGE | `{ value: number }` | > 0. Values above 100 are allowed (FR-022). |
| WEIGHT | `{ value: number \| null, source: "manual" \| "computed", missingOneRepMax?: true }` | Must be ≥ 0, in the program's unit (FR-021). When the column is bound, `source = "computed"` and the server fills in the value. If the exercise has no 1RM, the value is null and `missingOneRepMax: true` is set (FR-031). |
| RPE | `{ value: number, source: "manual" \| "computed" }` | Manual: 1–10 in steps of 0.5. Computed: a whole number 1–10, clamped (FR-023, FR-032). |
| RIR | `{ value: int }` | Integer ≥ 0 (FR-024). |

**Row-level rule (FR-026)**: if the row has a PERCENTAGE or RIR value, its WEIGHT cell must hold a value, either entered or computed. A bound weight that is missing a 1RM fails this rule, and the error points the user to set the 1RM.

## Exercise (catalog, seeded, read-only)

| Field | Type | Source in free-exercise-db |
|---|---|---|
| id | string | `id` (for example `Barbell_Squat`) |
| name | string | `name`, with a trigram index for search |
| instructions | string[] | `instructions` |
| images | string[] | `images`, served at `/api/exercise-images/{path}` |
| equipment | string? | `equipment`. Null or `"body only"` displays as "No equipment required". |
| category, level, force, mechanic | string? | Same names in the dataset |
| primaryMuscles, secondaryMuscles | string[] | Same names in the dataset |

## ProgramOneRepMax

| Field | Type | Rules |
|---|---|---|
| id | uuid | PK |
| programId | uuid → Program | |
| exerciseId | string → Exercise | Unique per program (FR-029). |
| value | decimal(7,1) | > 0, in the program's unit. |
| sourceWeight / sourceReps | decimal? / int? | Set when the value was estimated from a rep max. Reps must be 1–20 (research R1). |

## ProgramHistory

| Field | Type | Rules |
|---|---|---|
| id | uuid | PK |
| programId | uuid → Program | |
| sequence | int | 1, 2, 3, … and unique per program. |
| ownerId | uuid | The owner at the time of the save. Part of the hash input (R-08). |
| snapshot | jsonb | The full program content after the save: metadata, weeks, days, blocks, columns, rows, 1RMs. |
| prevHash | char(64)? | Null for sequence 1. |
| hash | char(64) | `sha256(canonicalJSON({ content: snapshot, ownerId, prevHash }))`. Unique. |
| createdAt | timestamptz | |

Append-only. There are no update or delete paths in code, and no cascade delete from Program.

## State transitions

- **Program**: `active → deleted` (sets `deletedAt`, and only that; R-10). There is no un-delete this iteration.
- **Day type**: `TRAINING → REST` is allowed only after the user confirms, and the day's blocks are removed in the draft (spec edge case). `REST → TRAINING` is always allowed.
- **Day labeling**: switching `NUMBERED → WEEKDAYS` is rejected if any week has more than 7 days. On a valid switch the web assigns the weekdays Mon, Tue, … in order; the user may change them, keeping them increasing. Switching `WEEKDAYS → NUMBERED` clears the weekdays.
- **Unit system**: fixed when the program is created. The spec has no requirement for changing it, so a Save that changes it is rejected.
- **Edit session (web only)**: `viewing → editing (draft) → [Save → viewing, version+1, history+1] | [Discard (confirmed) → viewing, draft dropped]`.
