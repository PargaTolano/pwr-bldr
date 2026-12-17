# Implementation Plan: Time, Distance and Power Metrics, Display Units, Status Highlighting, Set Notes and Weight Rounding

**Branch**: `004-metrics-status-notes-rounding` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/004-metrics-status-notes-rounding/spec.md`

## Summary

- **Metrics**: `ColumnType` gains TIME (seconds, to hundredths), DISTANCE (meters) and POWER
  (watts). Cells keep the `{ value }` shape, with new rules in `cellError`. The block column
  limit goes from 5 to 8.
- **Metric storage**: weights in kg and distances in m, at 4 decimals. Migration `0005` converts
  imperial programs. Calculations run in kg and no longer round weights. The 1-decimal display
  rounding of 002 moves to the browser, in the viewer's unit.
- **Display units**: conversion lives in `packages/shared` and is built on
  `@finegym/fitness-calc`, with a ×100 scaling wrapper so values read back exactly. Weight and
  distance units are per-user choices in local storage, never sent to the API.
- **Status highlighting**: four theme tokens (`success`, `info` and their readable text
  variants). Rows get an 8% tint and the status text a color.
- **Notes**:
  - The block section is relabeled "Coach Notes".
  - `ExerciseSet.notes` is renamed `failureReason`, keeping its old behavior.
  - A new always-visible `notes` field goes through the existing feedback machinery, for the
    same roles.
- **Weight rounding**: a per-user, per-block choice in local storage. Pure display functions
  round in the viewer's unit and mark rounded cells. A weight typed under rounding is saved
  rounded. RPE for rounded weights comes from the existing `/calc/preview` route.

Decisions and alternatives are in [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 5.9 (strict), Node.js 22, ESM.

**Primary Dependencies**:

- The existing stack: Express 5, Prisma 6, Zod 4, React 19, React Router, TanStack Query,
  shadcn/ui and Tailwind v4.
- `@finegym/fitness-calc` is added as a dependency of `packages/shared` (research R2). No new
  package enters the project.
- The shadcn `tooltip` component is added from the existing shadcn setup if it is not present.

**Storage**: PostgreSQL 17, migration `0005_metrics_notes`. Browser local storage holds display
preferences only.

**Testing**: Vitest, Supertest against real Postgres, React Testing Library (jsdom local storage).

**Target Platform**: desktop and mobile browsers; Linux containers via Docker Compose.

**Project Type**: web application (pnpm monorepo).

**Performance Goals**:

- A unit change redraws every value within 1 s, with no network call (SC-003).
- A rounded RPE comes from one debounced request per change of preferences or content.
- Writing a set note takes two clicks or fewer (SC-006).

**Constraints**:

- History is append-only and hash-chained (R-08), and nothing is physically deleted (R-10).
- A unit converted and back reads exactly as entered (FR-012).
- Display preferences never reach the server (FR-009, FR-027).

**Scale/Scope**: the existing limits stay (104 weeks, 31 days a week, 20 blocks a day,
100 exercises a block, 100 sets an exercise), except the column limit, which goes from 5 to 8.
Preferences are a few hundred bytes for each block with rounding.

## Constitution Check

Checked before research and again after design: **pass**, with one justified structural
deviation (see Complexity Tracking).

| Rule | How the design meets it |
|---|---|
| R-01 | Nothing outside Compose. The migration and the conversion step already run in Compose. |
| R-02 | Copies and coached copies carry `notes` and `failureReason` reset as for status. Nothing propagates. |
| R-03 | OWNER, coach included, can edit set Notes and failure reasons (spec Q2: B). |
| R-04 | A TRAINEE writes only feedback fields: status, failure reason, notes and performed values. Units and rounding change no program data. A weight typed under rounding needs edit permission, as before. |
| R-05 | The coach sees the trainee's notes and failure reasons in `GET`. |
| R-06, R-07, R-09, R-10, R-12–R-17, R-19 | Untouched. No new access level, share path, deletion, export, hub or job. |
| R-08 | The migration is followed by one conversion entry per program. Old entries are untouched. Feedback edits append as in 003. Preference changes create no entry. |
| R-11 | Programs keep `unitSystem`, used as the default display unit. Values reach the formulas in a single known unit (kg), and conversions happen before calculation, in the browser. |
| R-18 | `notes` and `failureReason` use the per-field `feedbackMeta` bookkeeping. |
| Library rule | Every conversion the library supports (kg↔lbs, in↔cm) goes through it (research R1). RPE and 1RM stay on its functions in the API. |
| Code structure | No new API module. Changes are in `programs`, `lib/calc` and `packages/shared/src/schemas`. Web additions go in `lib/` and `components/`. |
| Validation | Time, distance and power rules, the note limits and the preference schema all live in `packages/shared` and run in the API and the web. |
| Error handling | New 400 messages are listed in [contracts/api.md](./contracts/api.md). Bad local storage data falls back silently to defaults. |
| SDD rules | Only what the spec lists: no extra metrics, statuses or synced preferences. |

## Project Structure

### Documentation (this feature)

```text
specs/004-metrics-status-notes-rounding/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── api.md
│   └── display-preferences.md
└── tasks.md          # created by /speckit-tasks
```

### Source Code (changes only)

```text
prisma/
├── schema.prisma                        # ColumnType +TIME/DISTANCE/POWER; ExerciseSet.failureReason
│                                        #   (renamed), notes (new); 1RM Decimal(12,4)
└── migrations/0005_metrics_notes/       # enum values, rename/add, widen, imperial → kg, meta key
packages/shared/
├── package.json                         # + @finegym/fitness-calc
└── src/schemas/
    ├── units.ts                         # WeightUnit, DistanceUnit, rounding steps, converters,
    │                                    #   roundToStep, displayPreferences schema (new)
    ├── cell.ts                          # TIME/DISTANCE/POWER rules, parseTime/formatTime
    ├── content.ts                       # columns max 8, set failureReason + notes, feedback keys
    └── share.ts                         # feedbackInput: failureReason, notes
packages/shared/tests/                   # units.test (round trips), time.test, cell rules
apps/api/src/
├── lib/calc/                            # units.ts re-exports shared; workingWeight/computeRow
│                                        #   unrounded weights; oneRepMax 4 decimals
└── modules/programs/                    # failureReason/notes mapping, merge keys, feedback
                                         #   rule moves to failureReason, 1RM no 1-decimal
                                         #   rounding, preview without unitSystem
apps/api/tests/                          # migration (imperial → kg, rename), feedback, save,
                                         #   calc, convertHistory updates
apps/web/src/
├── index.css                            # success/info tokens and text variants
├── lib/
│   ├── displayPreferences.ts            # local storage store + useDisplayPreferences (new)
│   ├── weightDisplay.ts                 # displayWeight/parseWeight/rounding (new)
│   ├── metricFormat.ts                  # distance/time/power format and parse (new)
│   └── draftReducer.ts                  # failureReason/notes feedback fields
├── api/
│   ├── useCalcPreview.ts                # kg, no unitSystem
│   └── useRoundedRpe.ts                 # RPE for rounded weights (new)
├── routes/ProgramDetail.tsx             # unit selectors in the toolbar
└── components/
    ├── SetTable.tsx                     # Notes column, row highlight, per-type cells, rounding
    ├── SetStatusCell.tsx                # status colors, "Failure reason"
    ├── SetNotesCell.tsx                 # set Notes (new)
    ├── BlockCard.tsx                    # "Coach Notes", rounding selector and label
    ├── ColumnDialog.tsx, columnLabel.ts # new types, unit in headers
    ├── OneRepMaxPanel.tsx               # 1RM in viewer's unit
    └── UnitSelectors.tsx                # weight + distance selectors (new)
apps/web/tests/                          # units, rounding, highlighting, notes, preferences
```

**Structure Decision**: keep the monorepo layout. Shared conversion goes in
`packages/shared/src/schemas/units.ts` (research R2). Everything else extends existing files.

## Delivery order

1. **Shared foundations**:
   - `units.ts` with the round-trip tests;
   - the time, distance and power cell rules;
   - `failureReason` and `notes` in the schemas;
   - columns max 8.
2. **Database**: migration `0005` (enum, rename and add, widen, imperial → kg, meta key) and
   `migration.test.ts` against the shared converter. Calc goes unrounded and kg-only, with the
   API mapping. The conversion entry is checked through `convertHistory.test.ts`. Existing
   tests are updated for the new snapshot shape.
3. **Status highlighting (US2)**: the theme tokens and the row and text classes. Independent of
   the rest; it can ship right after step 1.
4. **Notes (US3)**: the "Coach Notes" label, the failure reason relabel, the Notes column, and
   the feedback route and merge keys.
5. **Units (US4)**: the preference store, the selectors, and conversion in every cell, the 1RM
   panel and the headers.
6. **Metric columns (US1)**: column dialog types, TIME/DISTANCE/POWER cells and performed values.
   Distance needs step 5.
7. **Rounding (US5)**: the block selector and label, `displayWeight` and its marker, read-only
   derived weights, typed rounding, and `useRoundedRpe`.

## Risks

- **Migration of imperial data** is the one irreversible step. `migration.test.ts` seeds
  imperial and metric programs before `0005` and checks:
  - every weight, performed weight and 1RM against `lbsToKg` through the R1 wrapper;
  - that metric programs are unchanged;
  - that the rename keeps the text and moves the `feedbackMeta` key.

  The quickstart asks for a volume backup.
- **Typing in converted inputs**: a controlled input that converts on every keystroke would
  mangle partial text ("100."). Weight and distance inputs keep local text and convert on
  commit, as `PerformedValue` already does.
- **Draft blocks and rounding**: preferences are keyed by block id. New and duplicated blocks
  already get client ids, which saves keep. A block deleted from a draft leaves a harmless
  preference entry.
- **Old history snapshots** keep `notes` meaning the failure reason and values in lbs. The
  history view shows snapshots as stored. The conversion entry makes the latest state
  consistent.
- **RPE preview load**: only viewers with rounding on, on blocks with computed RPE, call
  `/calc/preview`, with one debounced request per change.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|---|---|---|
| `@finegym/fitness-calc` also a dependency of `packages/shared`, and conversion code in `packages/shared/src/schemas/units.ts`. The constitution names it an API dependency, with unit conversion in `apps/api/src/lib/calc`. | Units are a per-viewer, device-only choice (spec clarification), so the browser must convert every value. The library rule requires its conversions to be used. `apps/api/src/lib/calc/units.ts` stays the API's single entry point by re-exporting. | Converting on the server needs a request per display change and sends preferences to the server, against FR-009. Hand-written factors in the web break the library rule. Duplicating the wrapper in `apps/web` creates two copies that can drift. |
