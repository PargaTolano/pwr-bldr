# Implementation Plan: Program Builder Core (Auth, Program List, Program Detail)

**Branch**: `001-program-builder-core` | **Date**: 2026-12-15 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/001-program-builder-core/spec.md`

## Summary

This feature delivers the first usable slice of pwr-bldr:
- Email and password accounts with server sessions.
- A list of the programs the user owns.
- A program editor: weeks → days (training or rest) → blocks. Each block holds a typed table (exercise, sets, reps, weight, %1RM, RPE, RIR) and notes.
- An exercise picker and detail dialog backed by the free-exercise-db dataset, bundled at build time.
- Program-level 1RMs with calculated working weights and RPE.

Edits are held as a draft and applied all at once on **Save**, which writes one hash-chained history entry (R-08). All calculations run in `apps/api/src/lib/calc` on top of `@finegym/fitness-calc`. Coaching, sharing and the hub are out of scope.

## Technical Context

**Language/Version**: TypeScript 5.x (strict) on Node.js 22 LTS. ESM throughout.

**Primary Dependencies**:
- **API**: Express 5, Prisma, Zod, express-session with connect-pg-simple, @node-rs/argon2, @finegym/fitness-calc 1.0.1.
- **Web**: React 19, Vite, React Router, TanStack Query, react-hook-form with the Zod resolver, shadcn/ui, Tailwind CSS (dark theme by default).

**Storage**: PostgreSQL 17 (official Docker Hub image). Prisma migrations live in `prisma/migrations`, and the `pg_trgm` extension is used for exercise search. Sessions are stored in Postgres.

**Testing**: Vitest in every workspace, Supertest with a real Postgres test database for the API, React Testing Library for the web.

**Target Platform**: Modern desktop and mobile browsers. Linux containers via Docker Compose.

**Project Type**: Web application (pnpm monorepo: `apps/api`, `apps/web`, `packages/shared`).

**Performance Goals**:
- Exercise search results in under 1 s (SC-006).
- Exercise dialog content in under 1 s (SC-007).
- Calc preview round trip in under 300 ms locally, so values update as the user types.

**Constraints**:
- Everything runs from one Compose file (R-01). Nothing outside Compose is needed at run time.
- No stack traces or database text reach users.
- Calculated weights are accurate to 0.1 of the unit (SC-005).

**Scale/Scope**: Personal or small-team use (tens of users). Programs are KB-sized, with on the order of 4–16 weeks × 7 days × a few blocks. About 900 catalog exercises. 4 screens.

No NEEDS CLARIFICATION items remain; all are resolved in [research.md](./research.md).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-checked after Phase 1 design.*

| Rule / principle | How this plan complies | Status |
|---|---|---|
| I / R-01 Single Compose | The `db`, `api` and `web` services live in `docker/docker-compose.yml`. The exercise data is downloaded at **build** time, so nothing outside Compose is used at run time (R5). | ✅ |
| II / R-02 to R-07 Ownership and sharing | Only owners exist this iteration. Every program query is scoped by `ownerId`, and anything not owned returns 404 (FR-007). Coach, trainee, share and hub rules aren't exercised and nothing contradicts them. | ✅ (N/A parts deferred) |
| III / R-08 History | One snapshot plus a SHA-256 chained entry per Save, append-only. The hash covers content, owner and previous hash (R7). | ✅ |
| III / R-10 Logical deletion | `deletedAt` on User and Program. No delete paths for either. History has no cascade delete. | ✅ |
| III / R-09 Ownership transfer | No coaching this iteration. | N/A |
| IV / R-11 Units | Each program stores its `unitSystem`. `lib/calc/units` is the single conversion point, and a test proves results match in both unit systems (R4). | ✅ |
| IV / R-12 No data export | No export endpoints. | ✅ |
| IV / R-14 Unique email | Normalized email with a DB unique index that includes deleted rows. 409 on duplicates. | ✅ |
| IV / R-17 Duplicate publishing | No hub. | N/A |
| V / R-19 Job idempotency | No background jobs, so the worker isn't scaffolded. | N/A |
| Tech stack | Matches the constitution exactly, and `fitness-calc` is used for every calculation it supports (R1 to R4). | ✅ |
| Structure / modules | Only the `users`, `programs` and `history` modules are created. Each has exactly `routes.ts`, `service.ts` and `schema.ts`, and each `schema.ts` re-exports from `packages/shared`. The catalog lives under `programs` (R9). | ✅ |
| Error handling | Status classes 400, 401, 403, 404, 409, 500 with friendly messages, the web maps errors to user messages, and Zod runs in both API and web. | ✅ |
| Zero Shadow Code | The worker and the notes, coaching, shares and hub modules aren't created. The only additions beyond the spec text are the column-type constraints below, which keep calculations unambiguous. | ✅ (see note) |

**Gate result: PASS.** It was re-checked after Phase 1 design (data model, contracts) with no new violations.

## Open design notes (to confirm in spec)

1. **One column per type per block.** The spec lets owners add typed columns but doesn't say whether a type may repeat. Calculations need exactly one source for each input (which %1RM drives the weight, which reps feed RPE). The design therefore requires exactly one EXERCISE column per block, created automatically and not removable, and at most one column of each other type. Per the constitution's Source of Truth rule, this should be added to spec.md as a requirement (for example FR-019a) before implementation.
2. **Computed RPE is a whole number.** `fitness-calc` returns whole reps-to-failure (research R3). Manual RPE keeps half steps.
3. **The 1RM estimate is the mean of seven formulas.** This is the kit's method, computed with `fitness-calc` (research R1). The kit itself isn't on npm and isn't installed.

## Project Structure

### Documentation (this feature)

```text
specs/001-program-builder-core/
├── plan.md              # This file
├── research.md          # Phase 0 decisions
├── data-model.md        # Phase 1 entities and validation
├── quickstart.md        # Phase 1 run and validation guide
├── contracts/
│   └── api.md           # REST and UI route contract
├── checklists/
│   └── requirements.md  # Spec quality checklist
└── tasks.md             # Phase 2 (/speckit-tasks, not created here)
```

### Source Code (repository root)

Only the folders this feature needs from the constitution's layout are created:

```text
.
├── apps
│   ├── api
│   │   ├── Dockerfile                 # build stage fetches pinned free-exercise-db
│   │   ├── src
│   │   │   ├── app.ts / server.ts
│   │   │   ├── lib
│   │   │   │   ├── calc               # oneRepMax.ts, workingWeight.ts, rpe.ts, units.ts (fitness-calc)
│   │   │   │   └── hash               # canonicalJson.ts, historyHash.ts
│   │   │   ├── middleware             # session.ts, requireAuth.ts, errorHandler.ts, logger.ts
│   │   │   └── modules
│   │   │       ├── users              # routes.ts, service.ts, schema.ts (auth)
│   │   │       ├── programs           # routes.ts, service.ts, schema.ts (programs, content save, 1RM, calc, exercises)
│   │   │       └── history            # routes.ts, service.ts, schema.ts
│   │   └── tests                      # unit (calc, hash) and integration (supertest)
│   └── web
│       ├── src
│       │   ├── api                    # fetch client, query hooks
│       │   ├── components             # ProgramTable, BlockCard, AddBlockDialog, ColumnDialog,
│       │   │                          # ExercisePicker, ExerciseDetailDialog, OneRepMaxPanel, WeekView, ui/ (shadcn)
│       │   ├── lib                    # errorMessages.ts, draftReducer.ts, units display
│       │   └── routes                 # Login, Signup, ProgramList, ProgramDetail, RequireAuth
│       └── tests
├── docker
│   └── docker-compose.yml             # db, api, web
├── packages
│   └── shared
│       ├── src/schemas                # auth, program, content, cell, calc, exercise
│       └── tests
└── prisma
    ├── schema.prisma
    ├── seed.ts                        # idempotent exercise upsert
    ├── generated                      # never hand-edited
    └── migrations
```

**Structure Decision**: This is the constitution's monorepo layout, trimmed to the apps and modules this iteration uses. `apps/worker` and `packages/shared/src/uniqueJobKey` are left out until a background job exists (R-19 is not yet needed).

## Complexity Tracking

No constitution violations to justify.
