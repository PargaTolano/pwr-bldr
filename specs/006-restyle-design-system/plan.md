# Implementation Plan: Restyle All Screens to the Design System

**Branch**: `006-restyle-design-system` | **Date**: 2026-12-19 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/006-restyle-design-system/spec.md`. Planning
instruction: "Make the design 100% faithful to the designed screens and their mobile versions."

## Summary

Rebuild the presentation of every screen so it matches the frames at 1440 and 390 px. The colour
and type tokens already exist; the gaps are in structure and layout (card nesting, set table,
1RM panel, mobile layouts, dialog contents). Work goes shared components first, then each screen,
and every frame is checked by measuring the running app against it. No API, database or
permission change.

Fidelity target (tighter than the spec's SC-002): sizes and positions within 1 px of the frame,
colours and type styles exact, on every drawn screen at its drawn width. The only differences
allowed are the ones listed in [contracts/ui.md](contracts/ui.md#accepted-differences).

## Technical Context

**Language/Version**: TypeScript, strict

**Primary Dependencies**: React 19, Vite, Tailwind CSS 4, shadcn/ui on radix-ui, dnd-kit,
TanStack Query, React Router 7. New dev-only dependency: `playwright-core`.

**Storage**: N/A (no schema or API change)

**Testing**: Vitest and Testing Library (behaviour); a Playwright visual check run in Docker
Compose (appearance)

**Target Platform**: Web, desktop and mobile browsers

**Project Type**: Web application in a pnpm monorepo

**Performance Goals**: No new ones

**Constraints**: R-01 (the visual check runs inside Docker Compose); no existing function,
permission or information removed; no new stored data

**Scale/Scope**: 3 routes plus sign-in pages, about 30 components, 16 drawn frames

## Constitution Check

| Gate | Result |
|---|---|
| I / R-01 Single Compose | Pass. The visual check is a Compose override; no host browser needed. |
| II, R-02 to R-07 Permissions | Pass. Actions offered to each role do not change. |
| III, IV, V | Not touched. |
| VI Design file governs UI | Pass. This feature implements it. |
| Design System: 44 px hit areas, keyboard, names | Pass. Kept; visual size follows the drawing. |
| R-13 deleted-trainee notice | Pass. Kept at the top of the program screen. |
| Zero Shadow Code | Pass. Controls drawn without behaviour (Tip box) are not built. |
| Code structure | Pass. New files sit in existing folders. |

Re-checked after design: unchanged. No violations.

## Project Structure

### Documentation (this feature)

```text
specs/006-restyle-design-system/
├── plan.md
├── research.md
├── data-model.md
├── contracts/ui.md
├── quickstart.md
├── frames/            # PNG export of each frame, made during implementation
└── tasks.md           # /speckit-tasks
```

### Source Code (repository root)

```text
apps/web/src/
├── index.css                 # tokens, type styles, breakpoints
├── components/ui/            # button, card, collapsible-section, table, cell-input, ...
├── components/               # WeekView, DayCard, BlockCard, ExerciseCard, SetTable,
│                             # OneRepMaxPanel, ProgramHeader, dialogs, TopBar
└── routes/                   # ProgramList, ProgramDetail, Login, Signup
apps/web/tests/               # behaviour tests, updated for new structure
apps/web/tests/visual/        # seed.mjs, capture.mjs, measure.mjs
docker/docker-compose.visual.yml
```

**Structure Decision**: Restyle in place; no new packages or modules.

## Delivery Order

1. **Visual check first**: frame exports, Compose override, seed data equal to the frames,
   capture and measurement. It fails on today's app and is the definition of done.
2. **Shared components** (story 1).
3. **Program screen** (story 2): header and 1RM panel; week, day, block, exercise nesting; set
   table and failure row; notes; menus; then the 390 px layout.
4. **Program list** (story 3), desktop then mobile cards.
5. **Dialogs** (story 4).
6. **Screens without frames** (story 5).
7. Final comparison of all frames and your review (SC-006).
