# Implementation Plan: Progress Dashboard, Trainee List and App-Wide Sidenav

**Branch**: `feat/trainee-dashboard` | **Date**: 2026-12-20 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/007-trainee-progress-dashboard/spec.md`

## Summary

Add per-exercise progress analytics for a lifter and for their coach, a trainee list for coaches,
and a sidenav that replaces the top bar on every authenticated screen.

One stored change: `ExerciseSet.performedAt`, set by the API on status changes and backfilled from
history. Analytics are calculated on request in the API (`lib/calc/progress.ts`, 1RM through
`@finegym/fitness-calc`) over a scope that keeps coached copies out of the coach's own data.
All relative dates are resolved in the browser, so the visual check can fix the date to Dec 20,
2026. The web adds an `AppShell` (sidenav rail / mobile top bar + drawer), three routes, and
Recharts-based charts through shadcn/ui. The 006 visual harness is extended with a 007 suite that
is written first and fails before the screens exist.

## Technical Context

**Language/Version**: TypeScript 5.9, strict

**Primary Dependencies**: API: Express 5, Prisma 6, Zod 4, `@finegym/fitness-calc` 1.0.1.
Web: React 19, Vite 8, React Router 7, TanStack Query 5, Tailwind CSS 4, shadcn/ui on radix-ui,
lucide-react. New: `recharts` (shadcn/ui Chart, research R10).

**Storage**: PostgreSQL 17; migration `0006_performed_at` (one nullable column and an index)

**Testing**: Vitest + supertest (API), Vitest + Testing Library (web), Playwright visual check in
Docker Compose (`pnpm visual:007`)

**Target Platform**: Web, desktop and mobile browsers; 390–1920 px

**Project Type**: Web application, pnpm monorepo (`apps/api`, `apps/web`, `packages/shared`)

**Performance Goals**: Dashboard results for one exercise over a year of daily training in under
2 s (SC-004); trainee list for tens of trainees in under 1 s

**Constraints**: R-01 (all in Compose); no export path (R-12); no new module beyond the
constitution's list; no test-only code in the API (research R5); no existing program-screen
function removed (FR-044)

**Scale/Scope**: 3 new routes, 1 shell, ~15 new components, 4 API routes, 10 frames

No open unknowns: all resolved in [research.md](research.md).

## Constitution Check

*Checked before Phase 0 and again after Phase 1.*

| Gate | Result |
|---|---|
| I / R-01 Single Compose | Pass. App, migration, backfill and visual check all run in Compose. |
| II / R-02, R-05 Ownership and coach visibility | Pass. Coach view reads only the coach's own coached copies (research R6). |
| R-03, R-04 Permissions | Pass. Dashboard is read only; no write route added (FR-004). |
| R-06 Share levels | Pass. Only active TRAINEE shares define coaching; FULL and VIEW_COPY never contribute. |
| III / R-08 History | Pass. History is read for the backfill, never changed; `performedAt` derives from a recorded edit and stays out of snapshots (research R2). |
| R-09 Coaching ends | Pass. Scope follows active shares, so the coach loses the data and the trainee gains it. |
| R-10 Logical deletion | Pass. Deleted programs excluded; deleted trainees still listed. |
| R-11 Units | Pass. Analytics in kg and m; display conversion through `packages/shared/.../units.ts`. |
| R-12 Aggregated data | Pass. Shown only to the trainee and their coach, inside the app; no export or share. |
| R-13 Deleted trainee notice | Pass. Top of content on program screens and on the coach view. |
| R-14 to R-18 | Not touched. |
| V / R-19 Background jobs | Not applicable. No job is added. The stack's worker aggregation is not used yet; see Complexity Tracking. |
| VI Design file governs UI | Pass. Screens built to the frames; the workspace switcher is not built (no spec). |
| Design System v1.4.0 | Pass. Sidenav, Nav item, Session bar, Mobile top bar as amended; 44 px hit areas, keyboard, names. |
| `@finegym/fitness-calc` for supported calculations | Pass. Est. 1RM reuses `estimateOneRepMax`. |
| Code structure and module list | Pass. Routes in `programs` and `coaching`; schemas in `packages/shared`; pure logic in `lib/calc` (research R13). |
| Error handling | Pass. 400 with field errors, 404 for unknown or not-coached trainee, friendly UI messages. |
| Zero Shadow Code | Pass. No handle field, picture upload, workspaces, export or test-only API code. |

Post-design re-check: unchanged, no violations.

## Complexity Tracking

| Departure | Why needed | Simpler alternative rejected because |
|---|---|---|
| Technology Stack says worker jobs aggregate exercise trends; 007 calculates on request in the API | No worker app exists yet; results depend on the viewer's time zone and window, so precomputed aggregates would not match; one exercise over a year is a few thousand sets, inside SC-004's 2 s (research R4) | Adding the worker app and R-19 job keys only for this feature adds a service with no gain in correctness or speed. Revisit when the worker app is built. |

## Project Structure

### Documentation (this feature)

```text
specs/007-trainee-progress-dashboard/
├── plan.md
├── research.md
├── data-model.md
├── contracts/
│   ├── api.md
│   └── ui.md
├── quickstart.md
├── checklists/requirements.md
├── frames/              # visual check report and screenshots (made by the suite)
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
prisma/
├── schema.prisma                         # ExerciseSet.performedAt + index
├── migrations/0006_performed_at/
└── backfillPerformedAt.ts                # run at API start, like convertHistory.ts
packages/shared/src/schemas/
└── progress.ts                           # query schemas, response types, handle helper
apps/api/src/
├── lib/calc/progress.ts                  # periods, summary, metrics (pure)
├── lib/access/progressScope.ts           # own / coach scope, trainee lookup
└── modules/
    ├── programs/{routes,service,schema}.ts   # performedAt on writes; GET /progress*
    └── coaching/{routes,service,schema}.ts   # GET /coaching/trainees*
apps/api/tests/                           # performedAt, backfill, progressCalc, progressAccess, trainees
apps/web/src/
├── api/progress.ts, api/coaching.ts      # TanStack Query hooks
├── components/shell/                     # AppShell, Sidenav, NavItem, SessionBar, MobileTopBar, NavDrawer
├── components/progress/                  # Filters, StatTiles, E1rmChart, MetricChart, OutcomesChart,
│                                         # EffortChart, BreakdownTable, ProgressEmpty
├── components/trainees/                  # TraineeTable, TraineeCard, TraineeFilters
├── components/ui/chart.tsx               # shadcn/ui Chart
├── lib/handle.ts, lib/progressFormat.ts  # handle/initials, "—", t / k lb, %, pts
├── routes/Progress.tsx, TraineeList.tsx, TraineeProgress.tsx
└── routes.tsx                            # AppShell layout route; TopBar off authenticated routes
apps/web/tests/                           # sidenav, progress, traineeList
apps/web/tests/visual/                    # --feature 007: targets.007.json, seed007.ts, scenes, accepted.007.json
docker/docker-compose.visual.yml          # FEATURE and DATABASE_URL for the visual service
package.json                              # "visual:007"
```

**Structure Decision**: Existing monorepo apps and folders; no new package or API module
(research R13).

## Delivery Order

1. **Visual check first** (FR-048): 007 targets from the design file, seed with backdated
   `performedAt`, fixed clock, scenes for the 10 frames. Runs and fails on today's app.
2. **Data**: migration, `performedAt` on both write paths, backfill, tests.
3. **Sidenav shell** (story 7): AppShell on every authenticated route; program screens keep every
   function; R-13 notice placement.
4. **Analytics API** (stories 1–4): scope, calculation, own-progress routes, tests against
   hand calculations (SC-001).
5. **Progress dashboard** (stories 1–4): filters, tiles, charts, table, empty and error states,
   mobile.
6. **Coaching** (stories 5–6): trainee list API and screen, coach view of a trainee.
7. **Visual pass**: fix or record every difference; design owner review (SC-008).

## Risks

- Drawn numbers may not all be reachable from one data set; each gap needs a recorded and
  approved accepted difference (contracts/ui.md).
- Running the 006 suite after this feature will report the old top bar; it is out of scope here
  (FR-054) and its targets need regenerating in a later change.
- Recharts output must be pinned with explicit geometry to meet 1 px; a custom renderer per mark
  is planned.
