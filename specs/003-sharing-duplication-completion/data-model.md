# Data Model: changes to 002

Base models: [001](../001-program-builder-core/data-model.md) and
[002](../002-sets-sorting-custom-exercises/data-model.md). Only changes are listed.

```text
User 1──* Program (owner)
Program 0..1──* Program (copiedFrom: coached and view-and-copy copies)
Program 1──* ProgramShare *──1 User (recipient)
                          *──1 User (sharedBy)
Column        + feedbackable
ExerciseSet   + status, notes, performed, feedbackMeta
```

## Enums

| Enum | Values |
|---|---|
| `ShareLevel` | `FULL`, `VIEW_COPY`, `TRAINEE` (R-06) |
| `SetStatus` | `PENDING`, `COMPLETED`, `ATTEMPTED` |

## ProgramShare (new)

| Field | Type | Rules |
|---|---|---|
| id | uuid | PK. |
| programId | uuid → Program | The shared program. For `TRAINEE`, the coached copy (R-15). |
| recipientId | uuid → User | Active account, not the program's owner. |
| sharedById | uuid → User | The owner when the share was made. For `TRAINEE`, the coach. |
| level | ShareLevel | Exactly one (R-06). |
| createdAt | timestamptz | |
| revokedAt | timestamptz? | Set on revoke or replacement. Rows are never deleted (R-10). |

- Partial unique index on `(programId, recipientId) WHERE revokedAt IS NULL`.
- Index on `(recipientId, revokedAt)` for the program list.
- An active share whose program is logically deleted gives no access and is not listed.

### Lifecycle

```text
share(level)      → active
share again (R-16) on the same program and recipient:
  FULL ⇄ VIEW_COPY → old row revoked, new row active (one transaction)
  FULL|VIEW_COPY → TRAINEE → old row revoked; new coached copy with its own active TRAINEE row
  (TRAINEE rows live on copies, so sharing an original never replaces them)
revoke FULL|VIEW_COPY → revoked; the recipient loses access at once
revoke TRAINEE        → revoked + ownership transfer (below)
```

### Ending coaching (FR-013a, R-09)

In one transaction: lock the program row; set `revokedAt`; set `Program.ownerId` to the
recipient; increment `version` and `editVersion`; append a history entry with the unchanged
snapshot and the new owner.

## Program (changed)

| Field | Type | Rules |
|---|---|---|
| copiedFromId | uuid? → Program | Set on coached and view-and-copy copies. Never followed for changes (R-02). |
| editVersion | int | Starts at 1 (`= version` for existing rows). Bumped by every write except feedback. Editing saves compare `baseVersion` with it (research R3). |
| version | int | Unchanged meaning: bumped by every write, feedback included. |

**Derived relation** for a user (research R10):

| Relation | Condition |
|---|---|
| `COACHED` | User is owner, and the program has an active `TRAINEE` share. |
| `OWNED` | User is owner, and no active `TRAINEE` share. |
| `SHARED` | User is the recipient of an active share of a non-deleted program. |

Coach and trainee shown in the list are the owner's and the recipient's emails of the active
`TRAINEE` share; otherwise "—".

## Column (changed)

| Field | Type | Rules |
|---|---|---|
| feedbackable | boolean | Default `false`. Edited in editing mode by OWNER or FULL. Part of the snapshot. Copied by copies and duplication. |

The Status column is not a `Column` row: it is drawn by the set table for every set (FR-024).

## ExerciseSet (changed)

| Field | Type | Rules |
|---|---|---|
| status | SetStatus | Default `PENDING`. New, migrated, duplicated and copied sets are `PENDING`. |
| notes | text | Default `""`, at most 500 characters. Editable only while `ATTEMPTED`; kept, hidden, otherwise (FR-027). |
| performed | jsonb | `{ [columnId]: number }`. Keys must be columns of the block. Each value follows the column type's rules (research R6). Writable by a trainee only for feedbackable columns. Kept but hidden when the column stops being feedbackable. Removed with its column. |
| feedbackMeta | jsonb | Internal (research R5): `{ [field]: { version: int, byTrainee: boolean } }`, with field `status`, `notes` or `performed.<columnId>`. Not in snapshots or API responses. Reset on copy and duplication. |

## History snapshot (changed)

Each set in a snapshot gains `status`, `notes` and `performed`; each column gains
`feedbackable`. `feedbackMeta`, `editVersion`, `copiedFromId` and shares are not content and
are not in snapshots. Entries are appended for:

| Event | Entries | `ownerId` |
|---|---|---|
| Editing save | 1, or 2 when R-18 applies (draft as sent, then merged) | program owner |
| Feedback write | 1, or 2 when a coach overwrites an unseen trainee change | program owner |
| Coached copy or "Copy to my programs" | first entry of the new program | new owner |
| Ending coaching | 1, same content | the trainee (new owner) |
| Conversion on upgrade | 1 per program whose snapshot shape changed | program owner |

Sharing, re-sharing and revoking `FULL` or `VIEW_COPY` shares do not change content and add no
entry.

## Validation (shared Zod schemas)

| Schema | Rules |
|---|---|
| `shareInput` | `email` (normalised like registration), `level` ∈ `ShareLevel`. |
| `feedbackInput` | `version` int ≥ 1; at least one of `status`, `notes` (≤ 500), `performed` (column id → number or `null` to clear). |
| `setSchema` | gains `status` (default `PENDING`), `notes` (≤ 500, default `""`), `performed` (default `{}`). |
| `columnSchema` | gains `feedbackable` (default `false`). |
| `structureIssues` | adds: performed keys must be columns of the block; performed values pass `cellError`. |
