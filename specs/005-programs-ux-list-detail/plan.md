# Implementation Plan: Programs UX Redesign — Program List and Program Detail

**Branch**: `ux/program-list|program-detail` | **Date**: 2026-12-18 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/005-programs-ux-list-detail/spec.md`

## Summary

Restyle and reorganize the program list and program detail screens to match the approved FigCraft design: a dark design-token theme (palette, text styles, 4 px spacing, radii, one menu shadow, Inter and JetBrains Mono, Lucide icons), a set table with fixed columns, status pills and a status menu, collapsible week/day/block/exercise sections with summaries and progress pills, mode-specific program headers (including a trainee "Coached by" note), and a program list with filter counts, name search and a Duplicate row action. Almost all work is in `apps/web`; the only server change is that "Copy to my programs" (and list Duplicate, which uses it) names copies "<name> (copy)". No database change.

## Technical Context

**Language/Version**: TypeScript 5.9 (strict), Node.js

**Primary Dependencies**: React 19, Vite 8, Tailwind CSS 4, shadcn/ui on Radix (`radix-ui`), lucide-react, TanStack Query, React Router 7, dnd-kit, Zod 4; Express API with Prisma 6. New: `@fontsource-variable/inter`, `@fontsource-variable/jetbrains-mono` (research R3).

**Storage**: PostgreSQL via Prisma — unchanged, no migration. Display preferences stay in local storage (004); new view state is in memory only.

**Testing**: Vitest + Testing Library (web), Vitest against the Compose database (API), Vitest (shared).

**Target Platform**: Web, modern evergreen browsers; reference widths 1440 px and 390 px.

**Project Type**: Web application (pnpm monorepo: `apps/web`, `apps/api`, `apps/worker`, `packages/shared`).

**Performance Goals**: Filter, search, collapse and status changes reflect on screen within one frame of input (no network for view state); list search over the full list is instantaneous for tens to low hundreds of programs.

**Constraints**: Dark only; WCAG AA contrast; 44 × 44 px touch targets on touch screens; no asset loaded from outside the Compose setup (R-01); existing 001–004 behavior unchanged (SC-006).

**Scale/Scope**: 2 screens (list, detail) in 4 permission modes, 6 dialogs restyled, ~14 existing components restyled, ~8 new UI primitives, 1 API behavior change.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Rule / principle | Impact | Status |
|---|---|---|
| I / R-01 Single Docker Compose | Fonts and icons are bundled npm packages, no CDN | ✅ Pass |
| II / R-02 Independent coached copies | Coached copy creation untouched; keeps source name | ✅ Pass |
| II / R-03 Owner full edit | Owner keeps every edit and feedback control in the new UI | ✅ Pass |
| II / R-04 Trainee edits only feedbackable fields | Trainee header has no Edit/Share/Copy; Duplicate hidden on trainee rows; server `CAN_COPY` unchanged | ✅ Pass |
| II / R-05 Coach sees trainee copy | Unchanged | ✅ Pass |
| II / R-06, R-16 Share levels | Role pill shows the level; share flow unchanged | ✅ Pass |
| II / R-07 Copier gets full permissions | Copy endpoint unchanged except name | ✅ Pass |
| III / R-08 Hash-chained history | Copy starts its own history (name included); day-type change saved as an ordinary draft save; view state never written | ✅ Pass |
| III / R-09, R-10 Ownership transfer, logical deletion | Unchanged | ✅ Pass |
| IV / R-11 Unit conversion | Summaries use existing `units.ts` conversions and 004 display preferences | ✅ Pass |
| IV / R-12 No data export | No new outbound path | ✅ Pass |
| IV / R-13 Notice for deleted trainee | Not touched: no deleted-trainee notice exists in the web app yet, and this feature adds none (outside its scope) | ✅ Pass (no change) |
| IV / R-14, R-17 | Not touched | ✅ Pass |
| V / R-19 Idempotent jobs | Not touched | ✅ Pass |
| Tech stack: React/Vite, shadcn/ui, Tailwind, dark default | New primitives follow shadcn patterns on Radix | ✅ Pass |
| Structure: module = routes/service/schema; `schema.ts` holds no logic | `copyName` lives in `packages/shared/src/schemas/program.ts` beside `programName` (same precedent as `units.ts`); API `schema.ts` only re-exports | ✅ Pass |
| Error handling: friendly messages | Duplicate failures use `friendlyMessage(error, "duplicate the program")` | ✅ Pass |
| Zero Shadow Code | Missed status, Tempo, Rest and Info usages not built | ✅ Pass |

**Post-design re-check (after Phase 1)**: unchanged — all pass. No Complexity Tracking entries.

## Project Structure

### Documentation (this feature)

```text
specs/005-programs-ux-list-detail/
├── plan.md              # This file
├── research.md          # Phase 0: design-to-code decisions R1–R19
├── data-model.md        # Phase 1: copy naming, tokens, view state, derived values
├── quickstart.md        # Phase 1: validation scenarios
├── contracts/
│   ├── api.md           # POST /programs/:id/copy naming change
│   └── ui.md            # roles, accessible names, controls per mode
├── checklists/
│   └── requirements.md
└── tasks.md             # Phase 2 (/speckit-tasks)
```

### Source Code (repository root)

```text
packages/shared/
├── src/schemas/program.ts          # + copyName()
└── tests/                          # + copyName tests

apps/api/
├── src/modules/programs/service.ts # copyToMyPrograms → copyProgram(..., { name: copyName(...) })
└── tests/copy.test.ts              # + naming, truncation, coached copy keeps name

apps/web/
├── package.json                    # + @fontsource-variable/inter, jetbrains-mono
├── src/main.tsx                    # import fonts
├── src/index.css                   # tokens, @theme, @utility text styles, shadow, radii
├── src/components/ui/
│   ├── button.tsx                  # variants primary/secondary/ghost/danger, sizes md/icon, coarse-pointer hit area
│   ├── input.tsx, checkbox.tsx, dialog.tsx, table.tsx, tabs.tsx, tooltip.tsx, textarea.tsx  # restyled
│   ├── badge.tsx                   # new: status / role / progress / rounding pill
│   ├── cell-input.tsx              # new: set-table input states
│   ├── dropdown-menu.tsx           # new: Radix menu
│   ├── segmented.tsx               # new: list filters with counts
│   ├── search-field.tsx            # new
│   ├── toggle-switch.tsx           # new
│   └── collapsible-section.tsx     # new
├── src/components/
│   ├── Icon.tsx                    # new: lucide defaults (16 px, 1.5 stroke)
│   ├── TopBar.tsx                  # new, used by routes/RequireAuth.tsx
│   ├── ProgramHeader.tsx           # new: extracted from ProgramDetail, 4 modes
│   ├── WeekView.tsx, DayCard.tsx, BlockCard.tsx, ExerciseCard.tsx   # headers, collapse, summaries, progress, More menu
│   ├── SetTable.tsx, SetStatusCell.tsx, SetNotesCell.tsx            # layout, pill + menu, no row tint
│   ├── BlockColumns.tsx            # "Table columns" menu (Show, drag, Log actual)
│   ├── RoundingSelect.tsx          # becomes the rounding pill
│   ├── OneRepMaxPanel.tsx          # restyle
│   └── *Dialog.tsx, ExercisePicker.tsx, Modal.tsx, ConfirmDialog.tsx  # dialog layout restyle
├── src/lib/
│   ├── programSummary.ts           # new: progress and summaries
│   ├── programListView.ts          # new: counts, search, canDuplicate, summary
│   └── useCollapsed.ts             # new: per-visit collapsed ids
├── src/routes/ProgramList.tsx, ProgramDetail.tsx, RequireAuth.tsx
└── tests/
    ├── programList.test.tsx        # updated: counts, search, Duplicate visibility, summary
    ├── programHeader.test.tsx      # new: 4 modes, trainee note
    ├── statusHighlight.test.tsx    # rewritten: pill colors/icons, no row tint
    ├── rounding.test.tsx           # updated: pill
    ├── collapse.test.tsx           # new
    ├── exerciseMenu.test.tsx       # new
    ├── progress.test.ts            # new: programSummary
    └── contrast.test.ts            # new: WCAG ratios of token pairs
```

**Structure Decision**: Existing pnpm monorepo. Changes are confined to `apps/web` (presentation), one function in `packages/shared` and one call site in `apps/api`. No new module, app or package.

## Implementation order (for /speckit-tasks)

1. Foundation — tokens, fonts, text utilities, `Icon`, restyled and new `ui/` primitives, contrast test (US1).
2. Server copy naming — `copyName`, `copyToMyPrograms`, API tests (FR-015a/b).
3. Set table — `CellInput`, status pill and menu, no row tint, Failure reason box, column widths, scroll container (US2).
4. Program detail — `ProgramHeader` modes, collapsible sections, summaries and progress, More menu, rounding pill, Columns menu, Coach notes, dialogs (US3).
5. Program list — top bar, header summary, segmented filters with counts, search, Duplicate, row layout (US4).
6. Mobile — breakpoint behavior and touch targets (US5).
7. Regression — update superseded tests and run the 001–004 suites (SC-006).

## Complexity Tracking

No constitution violations; nothing to justify.
