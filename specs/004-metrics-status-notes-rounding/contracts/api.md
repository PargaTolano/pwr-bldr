# API Contract: changes to 003

Base: [003 contracts](../../003-sharing-duplication-completion/contracts/api.md). Only changes
are listed here. Roles, session, the `X-Requested-With` header and the error codes are the same
as in 003. No route is added.

**Unit rule for every route**: weights are kg and distances are meters, in requests and responses,
whatever the program's `unitSystem`. `unitSystem` is returned only as the default display unit.

## `GET /api/programs/:id`

The content shape changes:

```text
columns[]: { …, type: "REPS" | "WEIGHT" | "PERCENTAGE" | "RPE" | "RIR"
                    | "TIME" | "DISTANCE" | "POWER" }            // ≤ 8 per block, one per type
sets[]:    { …, failureReason: string,     // was "notes" in 003
                notes: string,             // new, set Notes
                values:    { [columnClientId]: { value, source?, missingOneRepMax? } },
                performed: { [columnClientId]: number } }   // kg / m / s / W as per type
oneRepMaxes[]: { exerciseId, value /* kg, ≤ 4 decimals */, sourceWeight? /* kg */, sourceReps? }
```

Computed weights come back unrounded, to 4 decimals. The client rounds for display (research
R3).

## `PUT /api/programs/:id/content`

- Same rules as 003, with the shape above.
- `feedbackChanges` keys become `"<setId>:status"`, `"<setId>:failureReason"`,
  `"<setId>:notes"` and `"<setId>:performed.<columnId>"`.
- 1RM values are no longer rounded to 1 decimal on save; they keep up to 4 decimals.
- **400** gains:
  - `…sets.N.values.<columnId>` for TIME: "Enter a time from 0:00 to 999:59.99."
  - for DISTANCE: "Distance cannot be negative."
  - for POWER: "Enter a whole number of watts, 0 or more."
  - `…sets.N.notes` and `…sets.N.failureReason` over 500 characters.
  - `…columns.N.type` for a second column of the same type, as before, now up to 8 columns.

## `PATCH /api/programs/:id/sets/:setId/feedback`

```text
request: { version: int,
           status?: "PENDING" | "COMPLETED" | "ATTEMPTED",
           failureReason?: string,                           // ≤ 500; was "notes" in 003
           notes?: string,                                   // ≤ 500; any status (new meaning)
           performed?: { [columnClientId]: number | null } } // metric; null clears
200:     the full program content
```

- At least one of `status`, `failureReason`, `notes` or `performed` must be sent.
- `failureReason` is accepted only when the resulting status is `ATTEMPTED`; otherwise **400**
  on `failureReason`.
- `notes` is accepted with any status. It is never required, and neither is `failureReason`.
- Roles are unchanged: OWNER, FULL or TRAINEE. A TRAINEE `performed` key must be a feedbackable
  column, else **403**.
- R-18 ordering applies per field, `notes` and `failureReason` included.

## `POST /api/calc/preview`

```text
request: { oneRepMaxes: [{ exerciseId, value /* kg */ }],
           rows: [{ key, exerciseId, anchor, percentage?, weight? /* kg */, reps?, rpeMode }] }
200:     { results: [{ key, weight? /* kg, unrounded */, percentage?, missingOneRepMax?, rpe? }] }
```

- `unitSystem` is removed from the request. An extra field is ignored.
- The web also calls this route from viewing mode, to get RPE for weights rounded by the viewer
  (research R8).

## `POST /api/calc/one-rep-max`

The request `weight` is in kg. The response `oneRepMax` is in kg, rounded to 4 decimals instead
of 1; `formulas` is unchanged.

## No API for display preferences

Units and rounding never reach the server. See [display-preferences.md](./display-preferences.md).
