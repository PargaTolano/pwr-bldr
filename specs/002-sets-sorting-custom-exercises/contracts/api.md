# API Contract: changes to 001

Base contract: [001 API](../../001-program-builder-core/contracts/api.md). Only changes are
listed. Every route needs a session.

## Program content

`GET`/`PUT /api/programs/:id[/content]` keep their behaviour. In a block, `rows` is replaced by:

```text
columns: [{ clientId, name, type: REPS|WEIGHT|PERCENTAGE|RPE|RIR }],
exercises: [{ id?, exerciseId, exerciseName?, sets: [{ id?, values: { [columnClientId]: Cell } }] }]
```

Error paths look like `program.weeks.0.days.0.blocks.0.exercises.1.sets.2.values.<columnId>`.
An exercise the caller cannot see gives "Unknown exercise." on its `exerciseId`.

On save the server recalculates each set from its anchor (see
[data-model.md](../data-model.md#cell-sources-in-a-set-fr-024-to-fr-027)): a `computed` weight or
percentage sent by the browser is replaced, and a set with both typed keeps the percentage.
`boundPercentageColumnClientId` is no longer accepted.

## `POST /api/calc/preview`

Each item of `rows` is one set. Up to 10000.

```text
request row: { key, exerciseId, anchor: "percentage" | "weight" | "none",
               percentage?, weight?, reps?, rpeMode: "computed" | "manual" | "none" }
result:      { key, weight?: number|null, percentage?: number|null, rpe?: number|null,
               missingOneRepMax?: boolean }
```

- `anchor: "percentage"` returns `weight`; `anchor: "weight"` returns `percentage`; `"none"`
  (block without both columns) returns neither. `weight` may still be sent for RPE.
- `rpe` is calculated after the weight is resolved.

## `GET /api/exercises?query=&limit=`

- **200**: `[{ id: uuid, name, equipment, custom: boolean }]`
- Seeded exercises plus the caller's own.

## `GET /api/exercises/:id`

- **200**: `{ id, name, equipment, custom, category, level, force, mechanic, instructions,
  images: string[], primaryMuscles, secondaryMuscles }`
- **404**: unknown, not a uuid, or another user's.

## `POST /api/exercises` (new)

- **Headers**: `Content-Type: multipart/form-data`, `X-Requested-With: pwr-bldr`
- **Parts**:
  - `data`: JSON matching `CreateExerciseInput`
    `{ name, instructions?, equipment?, category?, level?, force?, mechanic?, primaryMuscles?, secondaryMuscles? }`
  - `images`: 0 to 5 files, each at most 5 MB, JPEG/PNG/WebP/GIF by content
- **201**: the exercise detail shape.
- **400**: invalid field (`fieldErrors.name`, …) or image (`fieldErrors.images`), stating the
  accepted types and size. Missing header. Nothing is created.
- **401**: no session.

## `GET /api/uploads/exercises/:exerciseId/:file` (new)

- **200**: the image, with `nosniff`.
- **404**: not the creator, or `file` is not one of the exercise's images.

## UI contract

| Where | Behaviour |
|---|---|
| Edit mode | A button labelled "Drag <item>" on every week, day, block, exercise and set. None in view mode. |
| Exercise in a block | Name (opens details), Change, Remove, a set table, "Add set". |
| Set line | Set number, one cell per column, Duplicate, Delete, drag handle. |
| Block | "Add exercise" and "Add column". The column dialog has no "Calculate from …" checkbox. |
| Weight and %1RM cells | Both always editable. The calculated one shows its value with an "auto" mark, or "1RM missing" with "Set 1RM". Typing in it makes it the typed one. |
| RPE cell | "auto" with the calculated value by default; typing overrides; "Auto" switches back. |
| Exercise picker | Each result shows equipment, a "Custom" mark and a details button; "Create exercise" opens the form. |
| Create form | All fields, image chooser; on success the new exercise is selected and both dialogs close. A 401 opens the log-in dialog and keeps the form. |
