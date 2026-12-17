# Research: Metrics, Display Units, Status Highlighting, Set Notes and Weight Rounding

Decisions for [plan.md](./plan.md). The spec has no open questions; these settle how to build it.

## R1. Metric storage and conversion precision

- **Decision**: store weights in kg and distances in m with 4 decimals. Conversions use the
  `@finegym/fitness-calc` functions (`lbsToKg`, `kgToLbs`, `inchesToCm`, `cmToInches`), each
  wrapped to scale the input by 100 and divide the result by 100. The library rounds every result
  to 2 decimals, so the wrapper keeps 4.
  - lbs → kg: `lbsToKg(lbs × 100) / 100`. kg → lbs: `kgToLbs(kg × 100) / 100`.
  - in → m: `inchesToCm(in × 100) / 10 000`. ft and yd go through inches (× 12, × 36).
  - m → in: `cmToInches(m × 10 000) / 100`. ft and yd divide the inches (÷ 12, ÷ 36).
- **Rationale**: the constitution says the library MUST be used for every calculation it supports,
  and it supports both conversions. With its own 2-decimal rounding, 100.01 lbs → 45.36 kg →
  100.00 lbs, which breaks FR-012. At 4 decimals, the round-trip error is below 0.0003 in every
  unit, far below the 0.005 that display rounding hides, so every 2-decimal entry reads back
  exactly (tested over the whole input range in `units.test.ts`).
- **Alternatives**: exact factors of our own (0.45359237): more precise, but this would do a
  calculation the library supports without the library. Storing in the entry unit with a unit tag:
  the user asked for metric storage.

## R2. Where conversion runs

- **Decision**: conversion functions and the unit enums live in
  `packages/shared/src/schemas/units.ts`. `@finegym/fitness-calc` becomes a dependency of
  `packages/shared` too. `apps/api/src/lib/calc/units.ts` re-exports them, so the API still has
  a single conversion module.
- **Rationale**: units are a per-viewer choice kept on the device (spec clarification), so the
  browser must convert every value it shows and every value it sends. The API needs the same
  functions for 1RM estimates and the migration check. One implementation used by both sides
  keeps them from drifting apart. The unit enums are also the Zod schemas that validate what is
  read back from local storage (R6), so `schemas/` is the right folder. `weightUnit` and
  `formatRpe` already set the precedent of helpers next to schemas.
- **Alternatives**: ask the server for conversions (a round trip for a display choice). Add the
  library to `apps/web` only (two copies of the wrappers).

## R3. Calculations in kg and display rounding

- **Decision**: every calculation runs in kg. `workingWeight` and the weight-to-percentage ratio
  no longer round the weight to 1 decimal. Computed weights are stored to 4 decimals. The
  1-decimal rounding of 002 moves to display: when the viewer's rounding is None, a computed
  weight is shown rounded to 1 decimal in the viewer's unit. Percentages keep 1 decimal.
  1RM estimates (`/calc/one-rep-max`) return 4 decimals, and the UI shows 1 decimal.
- **Rationale**: rounding to 0.1 kg before converting to lbs breaks old imperial programs:
  80% of a 225 lbs 1RM is 81.6 kg after rounding, shown as 179.9 lbs instead of 180. Rounding in
  the unit shown keeps 002's behavior for every viewer. R-11 holds: values reach the formulas in
  one known unit (kg), and the program keeps its unit system as its default display unit.
- **Alternatives**: keep rounding in kg (visible regressions in lbs).

## R4. Moving existing imperial data to kg

- **Decision**: migration `0005_metrics_notes` converts, for every `IMPERIAL` program:
  - each set's `values` cell and `performed` entry under its block's WEIGHT column;
  - `ProgramOneRepMax.value` and `sourceWeight`.

  It uses `round(x × 0.453592, 4)`, the same result as the R1 wrapper. The 1RM columns widen to
  `Decimal(12,4)`. Programs keep `unitSystem`. The existing conversion step
  (`appendConversionEntries`, run in Compose) then appends one history entry per program,
  because the snapshot shape changes (R5). Old entries are untouched (R-08).
- **Rationale**: SQL can do this in one transaction during `migrate deploy`. A block has at most
  one WEIGHT column, so each set joins to at most one column. `migration.test.ts` checks the SQL
  result against the shared wrapper for sample values, so the constant cannot drift from the
  library.
- **Alternatives**: convert in the TypeScript conversion step. It would need a marker column to
  stay idempotent, and old data would sit half-converted between the two steps.

## R5. Set notes and failure reason

- **Decision**: rename `ExerciseSet.notes` to `failureReason` (migration `RENAME COLUMN`, so
  existing text becomes the failure reason, FR-024), and add a new `notes` column (default `""`).
  In the API, the feedback route and the snapshots use `failureReason` and `notes`. Feedback keys
  become `<setId>:failureReason` and `<setId>:notes`. The migration renames the `notes` key in
  `feedbackMeta`. The "only while Attempted" rule (`NOTES_ONLY_ATTEMPTED`) moves to
  `failureReason`. `notes` has no status rule. Both use the 500-character `setNotes` schema.
- **Rationale**: the existing text already means "what went wrong". Renaming keeps it, with its
  R-18 bookkeeping, without copying data. Set Notes get the same editors as other feedback
  (OWNER, FULL, TRAINEE), so access checks do not change (spec Q2: B).
- **Alternatives**: keep `notes` as the failure reason and call the new field `setNotes`. The
  names would then say the opposite of what the UI shows.

## R6. Display preferences in local storage

- **Decision**: `apps/web/src/lib/displayPreferences.ts` keeps one object per account under the
  key `pwr-bldr:display:<userId>`:
  `{ weightUnit?: "kg" | "lbs", distanceUnit?: "m" | "yd" | "ft" | "in", rounding: { [blockId]: 1 | 1.5 | 2 | 2.5 | 5 } }`.
  - A missing unit means "use the program's default" (FR-010). A missing block means None.
  - It is parsed with a Zod schema from `packages/shared`. Invalid or unreadable data falls back
    to defaults without an error.
  - Reads and writes go through a `useSyncExternalStore` hook, so every table updates at once and
    other tabs follow through the `storage` event.
  - If writing throws (storage blocked or full), the choice stays in memory for the visit.
  - Nothing is sent to the API.
- **Rationale**: matches the spec's clarification. A key per user id keeps accounts apart on
  shared devices. Draft blocks already get client ids (`newId()` in `draftReducer`), and saves
  keep them, so rounding works on new and duplicated blocks. A duplicated block gets a new id,
  so it starts with no rounding (spec edge case).
- **Alternatives**: one key per preference (harder to validate as a whole). `sessionStorage` (not
  remembered).

## R7. Rounding behavior in the web app

- **Decision**: a pure function `displayWeight(cell, set, block, prefs)` in
  `apps/web/src/lib/weightDisplay.ts` returns `{ text, exact, rounded }`:
  - Rounding off: convert to the viewer's unit; computed values get 1 decimal, typed values
    2 at most.
  - Rounding on: convert, then round to the nearest multiple of the increment, with ties up
    (`Math.floor(x / step + 0.5) × step`, with an epsilon guard).
  - `rounded` is true when the shown value differs from the exact value. That drives the
    per-cell marker. Its tooltip, shown on hover and focus, gives `exact` (FR-030a).
  - In editing mode, when rounding is on and the set's anchor is `percentage` with a 1RM, the
    weight input is read-only and shows the rounded value (FR-028).
  - Otherwise a weight typed under rounding is rounded in the viewer's unit, then converted to
    kg before it goes into the draft (FR-029). The value saved is the rounded one: an ordinary
    edit in history.
  - The block label "Rounded to 2.5 kg" sits next to the selector in `BlockCard`.
- **Rationale**: display-only by design (spec Q1: B), so it belongs in the browser. Pure
  functions are easy to test across units and increments.
- **Alternatives**: round on the server per request (the server knows nothing of the
  preferences).

## R8. Computed RPE from the rounded weight

- **Decision**: when a viewer's rounding changes the shown weight of a set whose RPE is computed,
  the web asks the existing `POST /calc/preview` for that set's RPE. It sends
  `anchor: "none"`, the rounded weight in kg and `rpeMode: "computed"`. A hook
  `useRoundedRpe(program, prefs)` batches every such set in one request, debounced like
  `useCalcPreview`, and only shows the results.
- **Rationale**: RPE uses `estimateRepsAtWeight` from the library, which runs in the API. The
  preview route already does exactly this calculation. Only viewers with rounding on make the
  call.
- **Alternatives**: compute RPE in the browser (the calculation would leave `lib/calc`).

## R9. Time, distance and power cells

- **Decision**: `ColumnType` gains `TIME`, `DISTANCE` and `POWER`. Cells keep the `{ value }`
  shape:
  - TIME: seconds with 2 decimals, 0–59 999.99, a whole number of hundredths.
  - DISTANCE: meters, 0–100 000.
  - POWER: whole watts, 0–100 000.

  `cellError` checks them, and `performedError` reuses it. `parseTime` and `formatTime` in
  `cell.ts` accept `m:ss`, `m:ss.t`, `m:ss.tt` and plain seconds. They reject seconds ≥ 60 in
  `m:ss` form and more than 2 decimals, and show hundredths only when the value has a fraction.
  Distance input allows 2 decimals in the shown unit, checked before conversion. The block column
  limit rises from 5 to 8, one per type.
- **Rationale**: no new cell shape means no change to storage, merging or hashing. Seconds as a
  number keep the cell schema unchanged.
- **Alternatives**: store time as a string `m:ss.tt` (needs parsing everywhere and is harder to
  validate).

## R10. Status colors

- **Decision**: `index.css` gains `--success: #2EA043` and `--info: #0969DA` in both themes, and
  text variants `--success-text` / `--info-text`: `#1A7F37` / `#0969DA` in `:root`, and
  `#2EA043` / `#4493F8` in `.dark`. They are exposed through `@theme inline` as
  `--color-success`, `--color-info`, `--color-success-text` and `--color-info-text`.
  - `SetTable` rows use `bg-success/8` or `bg-info/8` by status.
  - The status select and its read-only label use `text-success-text` or `text-info-text`.
  - Pending gets no class.
- **Rationale**: Tailwind v4's opacity modifier mixes the color at 8% over the row. The colors
  come from the spec and its clarification.
- **Alternatives**: inline styles (bypass the theme, against FR-013).

## R11. History and conflicts

- **Decision**: set Notes and the failure reason follow 003 R4 and R5 unchanged: they are saved
  at once in viewing mode, go into the draft in editing mode, are merged on save, and are written
  coach first, trainee second.
  - Display preferences never reach the API, so they create no history and no conflict (FR-008,
    FR-031).
  - A weight typed under rounding is a normal draft change.
- **Rationale**: reuses tested machinery. Nothing new to reconcile.
