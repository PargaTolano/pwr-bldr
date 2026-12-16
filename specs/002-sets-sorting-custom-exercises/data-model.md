# Data Model: changes to 001

Base model: [001 data model](../001-program-builder-core/data-model.md). Only changes are listed.

```text
Block 1──* Column
Block 1──* BlockExercise *──1 Exercise *──0..1 User (creator)
BlockExercise 1──* ExerciseSet
```

## BlockExercise (replaces Row)

| Field | Type | Rules |
|---|---|---|
| id | uuid | PK. Made in the browser for new entries. |
| blockId | uuid → Block | Cascade. |
| position | int | 0-based, from array order. |
| exerciseId | uuid → Exercise | Required. Unique per block. Must be seeded or created by the saver. |

At most 100 per block.

## ExerciseSet

| Field | Type | Rules |
|---|---|---|
| id | uuid | PK. Made in the browser; a duplicate gets a new one. |
| blockExerciseId | uuid → BlockExercise | Cascade. |
| position | int | 0-based; shown as set `position + 1`. |
| values | jsonb | columnId → cell, with the cell rules of 001. |

Zero to 100 per exercise. The weight rule (001 FR-026) and all calculations apply per set.

### Cell sources in a set (FR-024 to FR-027)

| Cell | `source` | Meaning |
|---|---|---|
| weight or percentage | `manual` | Typed; the anchor. |
| weight or percentage | `computed` | Calculated from the anchor and the 1RM; `null` with `missingOneRepMax` when there is no 1RM. |
| RPE | `computed` | Calculated from the resolved weight, reps and 1RM. Default for new sets. |
| RPE | `manual` | Typed; overrides the calculation. |

- At most one of weight and percentage is `computed`, and only when the other is `manual`.
- Both `manual` (data saved before this change): the percentage is the anchor and the weight is
  recalculated, once a 1RM exists (FR-027).
- `cellError` allows `null` for a computed percentage, as it already does for weight and RPE.
- Calculated values are rounded to one decimal.

**Transitions**: typing in weight or percentage makes it the anchor and the other `computed`.
Clearing the anchor clears both. Removing either column, or changing its type, makes the
partner's computed values `manual`, dropping empty ones. Typing an RPE makes it `manual`;
"Auto" or clearing it makes it `computed`.

## Column

- `type` is one of `REPS`, `WEIGHT`, `PERCENTAGE`, `RPE`, `RIR`. `EXERCISE` and `SETS` are removed.
- `boundPercentageColumnId` is removed (migration `0003`): weight and percentage are linked
  whenever both columns exist (FR-024).
- At most one column per type, so at most 5. A block may have none.
- A new block starts with no columns.

## Exercise

| Field | Type | Rules |
|---|---|---|
| id | uuid | **New PK.** |
| slug | string | Name-derived (research R7). Indexed, not unique; unique among seeded rows. |
| createdById | uuid? → User | Null for seeded. Set by the server from the session. |
| createdAt | timestamptz | |
| name | string | 1–100 characters, trimmed. Required. |
| instructions | string[] | Up to 30 steps of up to 500 characters. |
| equipment, category, level, force, mechanic | string? | From the shared vocabularies. |
| primaryMuscles, secondaryMuscles | string[] | From the muscle vocabulary, no repeats. |
| images | string[] | Seeded: dataset paths. Custom: stored file names, in display order, up to 5. |

**Visibility** (FR-018): `createdById IS NULL OR createdById = current user`. Applied to search,
detail, images and the save-time existence check. Anything else is "not found".

**Lifecycle**: created once. No edit or delete in this feature.

## ProgramOneRepMax

`exerciseId` becomes a uuid. Otherwise unchanged.

## History snapshot

New entries use `blocks[].exercises[].sets[]` and uuid exercise ids. Old entries keep their
`rows` shape and are never rewritten.

## Migration `0002_sets_custom_exercises`

1. Catalog: add uuid ids, move the old id to `slug`, repoint `Row` and `ProgramOneRepMax`, add
   `createdById` and `createdAt`.
2. Stop with an error if any Sets value is over 100.
3. Each `Row` becomes a `BlockExercise` with the same id. It gets N sets, where N is its Sets
   value, or 1 if there is none. Each set copies the row's values without the Sets cell.
4. Delete `SETS` and `EXERCISE` columns, recreate the `ColumnType` enum, drop `Row`.

Then `prisma/convertHistory.ts` appends history entries (research R3).

## Migration `0003_linked_weight_percentage`

Drops `Column.boundPercentageColumnId` and its foreign key. Then `prisma/convertHistory.ts`
recalculates every program and appends an entry for each one that changed (research R14).

## Draft actions (web)

- `addExercise` (one empty set), `setExercise` (keeps sets), `removeExercise`
- `addSet` (computed RPE cell when the block has an RPE column), `duplicateSet` (copy directly
  below), `removeSet`, `setCell` (typing weight or percentage makes the other computed)
- `addColumn`/`updateColumn` no longer take a binding
- `moveWeek`, `moveDay` (weekdays stay in place), `moveBlock`, `moveExercise`, `moveSet`: each
  takes `from` and `to` within one parent
