# Implementation Plan: Hub, Program Visibility and Public Profiles

**Branch**: `feat/hub|public-profile|program-visibility` | **Date**: 2026-12-24 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/009-hub-public-profiles/spec.md`

## Summary

Programs become private or public. Any signed-in user can open a public one as a visitor, rate it and
copy it. The Hub lists, searches, sorts and filters them. Public profiles add featured programs,
coaching reviews and coaching requests.

Visitors are a new role in the existing access check. One pure function, `toPlan`, removes training
data and 1RMs, and is shared by the visitor's response, copies made by others and the
duplicate-publish hash. Visibility, tags and description are saved with the program. Migration
`0008` is independent of the parallel account feature.

History hashes gain the program's id, so identical programs no longer collide. Migration `0009` and a
one-time step recalculate the existing ones (R18).

Work is split in two: stories 1 to 6 now, stories 7 to 9 after the account feature is merged.

## Technical Context

**Language/Version**: TypeScript 5.9, strict

**Primary Dependencies**: API: Express 5, Prisma 6, Zod 4, `@finegym/fitness-calc`. Web: React 19,
Vite 8, React Router 7, TanStack Query 5, Tailwind CSS 4, shadcn/ui on radix-ui, lucide-react. No new
dependency.

**Storage**: PostgreSQL 17; migrations `0008_hub_profiles` (4 new tables, 3 changed) and
`0009_history_program_id` (1 new table)

**Testing**: Vitest + supertest (API), Vitest + Testing Library (web), Playwright visual check in
Docker Compose (`pnpm visual:009`)

**Target Platform**: Web, desktop and mobile browsers; 390–1920 px

**Project Type**: Web application, pnpm monorepo (`apps/api`, `apps/web`, `packages/shared`)

**Performance Goals**: Hub results in under 1 s with 1,000 public programs (SC-004)

**Constraints**: R-01 (all in Compose); training data never leaves the API for visitors (FR-007); no
dependency on migration `0007` or its columns before the merge

**Scale/Scope**: 2 new routes, 1 new API module (`hub`), about 16 new components, 13 new API routes, 22
frames

No open unknowns: all resolved in [research.md](research.md).

## Constitution Check

*Checked against v2.0.0 before Phase 0 and again after Phase 1. R-08 checked again against v4.0.0 on
2026-12-27.*

| Gate | Result |
|---|---|
| I / R-01 Single Compose | Pass. Nothing new outside Compose. |
| R-02 Independent copies | Pass. Coaching copies unchanged. |
| R-03 Owner edits everything | Pass. |
| R-04 Trainee limits | Pass. A trainee gains only "End coaching". |
| R-05 Coach sees the copy | Pass. |
| R-06 Share levels, private copying | Pass. Levels unchanged; `canCopy` is owner or public (R1). |
| R-07 Hub copies | Pass. Visitors copy with full permissions; a session is always required. |
| R-08 History | Pass. Visibility, tags and description enter snapshots (R7). Hashes include the program's id. Existing hashes are recalculated once, as the rule's exception requires; no snapshot changes (R18). |
| R-09 End of coaching | Pass. One function, one transaction, four reasons (R8). |
| R-10 Logical deletion | Pass. Ratings and reviews are neither accounts nor programs. |
| R-11 Units | Pass. Values are copied in stored units. |
| R-12 Aggregated data | Pass. Averages and counts are shown inside the app only; no export. |
| R-13 Deleted trainee | Pass. `FORMER_COACH`, read only, without copying (R8). |
| R-14 Unique email | Not touched. |
| R-15, R-16 Links and re-sharing | Pass. |
| R-17 Duplicate publishing | Pass. Content hash, database index, clear message (R5). |
| R-18 Edit order | Not touched. |
| V / R-19 Jobs | Not applicable, no job. |
| VI Design file | Pass. Differences are listed in contracts/ui.md. |
| Code structure | Pass. `hub` is a listed module; schemas in `packages/shared` (R16). |
| Error handling | Pass. Existing statuses plus an optional `code` (R6). |
| Zero Shadow Code | Pass. |

Post-design re-check: unchanged, no violations.

## Project Structure

### Documentation (this feature)

```text
specs/009-hub-public-profiles/
├── plan.md, spec.md, research.md, data-model.md, quickstart.md
├── contracts/{api,ui}.md
├── checklists/requirements.md
├── frames/              # made by the visual suite
└── tasks.md             # /speckit-tasks
```

### Source Code (repository root)

```text
prisma/
├── schema.prisma
├── migrations/0008_hub_profiles/, 0009_history_program_id/
└── rehashHistory.ts                      # one-time step, before convertHistory.ts
packages/shared/src/schemas/
├── program.ts, content.ts, share.ts      # visibility, tags, description, null 1RM, roles
├── hub.ts                                # Hub query and cards, ratings, tag key
└── profile.ts                            # profile, reviews, requests (after the merge)
apps/api/src/
├── lib/access/programAccess.ts           # new roles, canCopy
├── lib/access/planView.ts                # toPlan
├── lib/access/coachedTime.ts             # after the merge
├── lib/hash/planHash.ts, historyHash.ts  # historyHash gains programId
├── middleware/errorHandler.ts            # code
└── modules/
    ├── hub/{routes,service,schema}.ts
    ├── programs/, shares/, coaching/     # changed
    └── users/                            # profile, after the merge
apps/web/src/
├── api/hub.ts, api/profile.ts
├── components/program/                   # VisibilitySelect, VisibilityTag, ProgramStats, RateMenu,
│                                         # CopyNotice, CoachingEndedNotice, DescriptionField
├── components/hub/                       # ProgramCard, SortControl, HubFilters
├── components/profile/                   # ProfileHeader, RatingBreakdown, ReviewCard, ReviewDialog
├── components/trainees/                  # CoachingRequests, AcceptRequestDialog
├── components/ui/                        # tag-input, rating-input, rating, notice
└── routes/Hub.tsx, routes/PublicProfile.tsx
apps/web/tests/visual/                    # 009 suite
```

**Structure Decision**: Existing monorepo and the constitution's module list.

## Delivery Order

1. **Visual check first** for the frames of stories 1 to 6. It fails on today's app.
2. **Foundation**: migration, schemas, null 1RMs, roles, `toPlan`, error codes.
3. **Visibility** (US1) and **copying** (US2). Ship together: US2 closes copying that US1 makes public.
4. **Hub** (US3), then **tags and description** (US4), **ratings** (US5), **end of coaching** (US6).
5. **Merge point**: the account feature reaches `main` and is merged into this branch. Reconcile.
6. **Profiles** (US7), **reviews** (US8), **requests** (US9), skeletons.
7. **Visual pass** and design owner review.
8. **History hashes** (FR-013a, FR-013b): formula, migration `0009`, one-time recalculation.

## Risks

- **A new read path leaks training data.** `getProgram` is the only route that returns content to a
  visitor, and a test compares its whole response with a list of allowed values.
- **Two branches change coaching end and account deletion.** The merge point has its own tasks, and
  `endCoachingForDeletedAccount` is the agreed boundary.
- **Null 1RMs reach code that expects a number.** The type change makes the compiler list every use.
- **Existing tests assert that shares can copy.** They change with US2, on purpose (R-06).
- **Drawn numbers** (214 programs, 1,284 copies) need seeding by SQL; gaps become recorded differences.

- **The recalculation makes an altered history look valid, or stops halfway.** Every history is checked
  before it is changed, and everything happens in one transaction. A failure stops the start of the app and names
  the program and entry.

## Complexity Tracking

No violations.
