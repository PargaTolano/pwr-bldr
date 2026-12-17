# Data Model: Metrics, Display Units, Status Highlighting, Set Notes and Weight Rounding

Changes to the model of [003](../003-sharing-duplication-completion/data-model.md). Everything
else is unchanged.

## Database (migration `0005_metrics_notes`)

### `ColumnType` enum

Gains `TIME`, `DISTANCE` and `POWER`. Each type appears at most once per block, so a block can
now hold up to 8 columns, up from 5.

### `ExerciseSet`

| Field | Change | Rule |
|---|---|---|
| `failureReason` | **renamed** from `notes`; existing text kept (FR-024) | ≤ 500 chars; written only while status is `ATTEMPTED`; kept, hidden, otherwise |
| `notes` | **new**, `text`, default `''` | ≤ 500 chars; any status; editable by OWNER, FULL, TRAINEE (FR-021) |
| `values` | weight cells of imperial programs converted to kg (research R4) | see Cell values |
| `performed` | weight entries of imperial programs converted to kg | see Cell values |
| `feedbackMeta` | key `notes` renamed `failureReason` | internal (R-18) |

### `ProgramOneRepMax`

| Field | Change |
|---|---|
| `value` | `Decimal(7,1)` → `Decimal(12,4)`, in kg (imperial values converted) |
| `sourceWeight` | `Decimal(8,2)` → `Decimal(12,4)`, in kg (imperial values converted) |

### `Program`

`unitSystem` stays. Its meaning becomes "default display unit" (kg/m for `METRIC`, lbs/yd for
`IMPERIAL`), and it still cannot change after creation. It no longer says what unit stored
values are in: all stored values are metric.

## Cell values (JSON, per column type)

| Type | Stored as | Valid stored range | Entered / shown as |
|---|---|---|---|
| WEIGHT | kg, ≤ 4 decimals | 0 – 100 000 | viewer's weight unit (kg, lbs) |
| DISTANCE (new) | m, ≤ 4 decimals | 0 – 100 000 | viewer's distance unit (m, yd, ft, in), ≤ 2 decimals as entered |
| TIME (new) | seconds, whole hundredths | 0 – 59 999.99 | `m:ss` or `m:ss.tt`; plain seconds accepted on entry |
| POWER (new) | watts, whole | 0 – 100 000 | `N W` |
| REPS, PERCENTAGE, RPE, RIR | unchanged | unchanged | unchanged |

Computed weights are stored unrounded to 4 decimals (research R3). Performed values follow the
same per-type rule (`performedError`).

## History snapshots

- Sets gain `notes` and `failureReason`; the old snapshot `notes` meant the failure reason.
- Weights and 1RMs are in kg.
- The conversion step appends one entry per program with the new shape (research R4). Older
  entries keep their old shape and units, as R-08 requires.

## Device-only: display preferences (never in the database)

Key `pwr-bldr:display:<userId>` in browser local storage, validated by `displayPreferences` in
`packages/shared/src/schemas/units.ts`:

| Field | Type | Default when missing |
|---|---|---|
| `weightUnit` | `"kg" \| "lbs"` | program's unit system (kg / lbs) |
| `distanceUnit` | `"m" \| "yd" \| "ft" \| "in"` | program's unit system (m / yd) |
| `rounding` | `{ [blockId: uuid]: 1 \| 1.5 \| 2 \| 2.5 \| 5 }` | block absent = None |

Rules:

- If the stored data fails validation, the whole object is replaced by defaults. Each user id has
  its own key.
- Setting None removes the block's entry.
- Entries for deleted blocks are harmless and left in place.

## State: set feedback (unchanged statuses)

`PENDING ⇄ COMPLETED ⇄ ATTEMPTED`; any status may change to any other. No new status (FR-018).

| Status | Failure reason | Notes | Row highlight |
|---|---|---|---|
| `PENDING` | hidden, kept | shown | none |
| `COMPLETED` | hidden, kept | shown | success #2EA043 at 8%; text success variant |
| `ATTEMPTED` | shown, optional | shown | info #0969DA at 8%; text info variant |
