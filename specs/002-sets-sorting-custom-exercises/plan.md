# Implementation Plan: Set Tables, Drag Sorting and Custom Exercises

**Branch**: `002-sets-sorting-custom-exercises` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/002-sets-sorting-custom-exercises/spec.md`

## Summary

- A block holds **exercises**, and each exercise holds **sets**. The `Row` table becomes
  `BlockExercise` plus `ExerciseSet`, and the `EXERCISE` and `SETS` column types go away.
- Weeks, days, blocks, exercises and sets are reordered in the draft with drag handles
  (dnd-kit). Save already derives positions from array order, so sorting needs no new endpoint.
- The catalog gets a uuid primary key, a non-unique name-derived `slug` and a creator.
  Users create private exercises, with images, through one multipart endpoint.
- Images are written under `/uploads`, a named Compose volume.
- Weight and %1RM are always linked in a block that has both (FR-024 to FR-027). The cell
  `source` marks which one was typed; the other is calculated, then RPE. The weight-to-percentage
  binding (`boundPercentageColumnClientId`) is removed, and a recalculation step records the
  change for existing programs.

Decisions and alternatives are in [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 5.9 (strict), Node.js 22, ESM.

**Primary Dependencies**: existing stack (Express 5, Prisma 6, Zod 4, React 19, TanStack Query,
shadcn/ui). New: `multer` 2 (API); `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities` (web).

**Storage**: PostgreSQL 17; local files in `/uploads` (constitution 1.1.0).

**Testing**: Vitest, Supertest against real Postgres, React Testing Library.

**Target Platform**: Desktop and mobile browsers; Linux containers via Docker Compose.

**Project Type**: Web application (pnpm monorepo).

**Performance Goals**: a drop shows the new order within 1 s (SC-003).

**Constraints**: no external storage; history entries are never rewritten (R-08).

**Scale/Scope**: up to 104 weeks, 20 blocks a day, 100 exercises a block, 100 sets an exercise;
up to 5 images of 5 MB per custom exercise.

## Constitution Check

Checked before research and again after design: **pass**, no violations.

| Rule | How the design meets it |
|---|---|
| R-01 | `/uploads` is a named volume in `docker/docker-compose.yml`; new libraries are bundled in the image. |
| R-03, R-04 | Sorting and set editing exist only in the owner's edit mode. No trainee path exists. |
| R-08 | Saves are unchanged: one entry per save. The data conversion **appends** an entry for each converted program; old entries stay untouched. |
| R-10 | Accounts and programs are still only logically deleted. Removing sets edits a program's content, which history keeps. |
| R-11 | Calculations run per set through the same `lib/calc` functions. Weight and 1RM share the program's unit, so percentage = weight ÷ 1RM needs no conversion. |
| R-08 (linking) | The recalculation step appends one entry for each program it changes and rewrites no entry (research R14). |
| `@finegym/fitness-calc` | Still used for RPE. Percentage from weight is a ratio the library does not offer (research R11). |
| File storage | Local `/uploads` only. |
| Validation | Exercise fields are Zod schemas in `packages/shared`, used by API and web. |
| Code structure | No new API module. Exercise routes stay in `programs` (`routes.ts`, `service.ts`, `schema.ts`); file handling goes in `lib/uploads` and `middleware`. |
| Error handling | Upload failures map to 400 with friendly messages. |

## Project Structure

### Documentation (this feature)

```text
specs/002-sets-sorting-custom-exercises/
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/api.md
└── tasks.md          # created by /speckit-tasks
```

### Source Code (changes only)

```text
prisma/
├── schema.prisma                 # BlockExercise, ExerciseSet, Exercise uuid/slug/creator
├── migrations/0002_sets_custom_exercises/
├── migrations/0003_linked_weight_percentage/  # drops Column.boundPercentageColumnId
├── convertHistory.ts             # appends history entries for converted and recalculated programs
└── seed.ts                       # upsert seeded exercises by slug
packages/shared/src/schemas/      # content, cell, exercise (vocabularies, create input, slug), calc
apps/api/src/
├── lib/uploads/                  # image type check, atomic write/remove
├── lib/calc/                     # computeRow: weight ⇄ percentage, then RPE; applyCalculations per set
├── middleware/                   # upload (multer), requireJson exception
└── modules/programs/             # save/load tree, catalog visibility, create exercise
apps/web/src/
├── components/                   # SortableList, DragHandle, ExerciseCard, SetTable (replaces
│                                 #   ProgramTable), CreateExerciseDialog, ExercisePicker
├── lib/draftReducer.ts           # exercise, set and move actions; linked weight/percentage cells
└── api/                          # multipart create, set-based calc preview
docker/docker-compose.yml         # uploads volume, UPLOADS_DIR, convert step
```

**Structure Decision**: keep the existing monorepo layout from 001.

## Delivery order

1. Set tables: schema, migration, history conversion, API, web (US1).
2. Drag sorting (US2).
3. Catalog key and custom exercises (US3).
4. Image upload (US4).
5. Linked weight and %1RM, RPE calculated by default (FR-024 to FR-027): shared rules, calc,
   migration `0003` and recalculation, web cells and column dialog.

The migration in step 1 and the one for step 3 are written as a single `0002` migration, so
schema work for both happens first.

## Risks

- **One-way migration**: it replaces `Row` and the catalog key. Back up the `db-data` volume if
  the current development data matters.
- **Over 100 sets**: the old Sets value had no practical limit. The migration stops with an error
  naming the rows instead of truncating them.
- **Recalculation on upgrade**: weights of sets that held both a typed weight and a typed
  percentage are replaced (FR-027), and a set holding only one of the two gains the other. Every
  program with a column gets one new history entry, because the column shape changes.
- **Drag gestures in tests**: jsdom has no layout, so tests cover the move actions and handles;
  pointer, touch and keyboard dragging are checked by hand ([quickstart.md](./quickstart.md)).

## Complexity Tracking

No violations.
