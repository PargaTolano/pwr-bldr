# Implementation Plan: Program Sharing, List Tabs, Duplication and Set Completion

**Branch**: `003-sharing-duplication-completion` | **Date**: 2026-12-16 | **Spec**: [spec.md](./spec.md)

**Input**: Feature specification from `specs/003-sharing-duplication-completion/spec.md`

## Summary

- **Sharing**: one `ProgramShare` table with a three-value level enum (R-06). A `TRAINEE`
  share sits on a coach-owned copy and is the coaching link (R-02, R-15). Shares are revoked,
  never deleted. Revoking a trainee share transfers the copy to the trainee in one transaction
  (R-09).
- **Access**: one function resolves the caller's role (owner, full, view and copy, trainee) and
  every program route checks it (FR-012).
- **List tabs**: the list endpoint returns every program the user can open with its relation;
  the browser filters into All, Owned, Shared and Coached.
- **Duplication**: three draft actions clone a week, day or block with new ids and reset
  feedback. Save persists them as before.
- **Set completion**: sets gain status, notes and performed values; columns gain a feedbackable
  flag. Feedback outside editing mode uses a per-set `PATCH` route that never conflicts with a
  draft. A second program version (`editVersion`) lets drafts ignore feedback (FR-029a), and
  per-field bookkeeping applies R-18 (coach first, trainee final).

Decisions and alternatives are in [research.md](./research.md).

## Technical Context

**Language/Version**: TypeScript 5.9 (strict), Node.js 22, ESM.

**Primary Dependencies**: existing stack (Express 5, Prisma 6, Zod 4, React 19, React Router,
TanStack Query, shadcn/ui, dnd-kit). No new dependency. shadcn `tabs` and `checkbox` components
are added from the existing shadcn setup if not present.

**Storage**: PostgreSQL 17. Migration `0004_sharing_feedback`.

**Testing**: Vitest, Supertest against real Postgres, React Testing Library.

**Target Platform**: Desktop and mobile browsers; Linux containers via Docker Compose.

**Project Type**: Web application (pnpm monorepo).

**Performance Goals**: a duplicate is visible within 1 s (SC-005); a status change in two clicks
(SC-006); sharing in under 30 s (SC-001).

**Constraints**: history is append-only and hash-chained (R-08); no physical deletion (R-10);
ownership transfer is atomic (R-09); trainee value is final on concurrent feedback (R-18).

**Scale/Scope**: existing limits (104 weeks, 31 days a week, 20 blocks a day, 100 exercises a
block, 100 sets an exercise). Shares are not capped; a user's list holds tens to hundreds of
programs.

## Constitution Check

Checked before research and again after design: **pass**, no violations.

| Rule | How the design meets it |
|---|---|
| R-01 | No new service or dependency outside Compose. The conversion step already runs in Compose. |
| R-02 | A trainee share creates a copy owned by the coach with new ids everywhere (research R7). Nothing reads `copiedFromId` to propagate changes. |
| R-03 | OWNER can do every action, including feedback in both modes (research R2 table). |
| R-04 | TRAINEE can only write status, notes and performed values of feedbackable columns, through the feedback route; it cannot reach `PUT …/content`. Checked in the service from the request body. Feedbackable flags are set by the coach (FR-008a). |
| R-05 | The coach owns the copy, so `GET` returns the trainee's feedback. |
| R-06 | `ShareLevel` DB enum with exactly three values; one level per share row. |
| R-07, R-17 | Hub not built (non-goal). Untouched. |
| R-08 | Every content change appends entries; nothing rewrites one. Feedback, copies, transfers and conversion all append (data-model history table). |
| R-09 | Revoking a trainee share revokes, transfers ownership and appends history in one transaction (research R11). Coach-account deletion does not exist yet. |
| R-10 | Shares get `revokedAt`; programs keep logical deletion. |
| R-11 | Calculations unchanged. Performed values are typed and never passed to formulas. |
| R-12 | No export path added. |
| R-13 | Account deletion does not exist yet; noted in the spec's assumptions. |
| R-14 | Recipient lookup uses the existing unique, normalised email. |
| R-15 | Each trainee share references its copy, and the copy references its source through `copiedFromId`. |
| R-16 | Re-sharing revokes the previous active share and creates the new one in one transaction. |
| R-18 | Per-field `feedbackMeta` detects concurrent coach and trainee changes; the coach's value is recorded first, the trainee's second and final (research R5). |
| R-19 | No background job added. |
| Code structure | New modules `shares` (share, list, revoke) and `coaching` (end coaching), each with exactly `routes.ts`, `service.ts`, `schema.ts`. Access check in `apps/api/src/lib/access`. Schemas in `packages/shared/src/schemas`. |
| Validation | `shareInput`, `feedbackInput` and the extended content schemas live in `packages/shared` and run in API and web. |
| Error handling | 400/403/404/409 as in [contracts/api.md](./contracts/api.md), with messages chosen from the action. |

## Project Structure

### Documentation (this feature)

```text
specs/003-sharing-duplication-completion/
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
├── schema.prisma                       # ShareLevel, SetStatus, ProgramShare; Program.copiedFromId,
│                                       #   editVersion; Column.feedbackable; ExerciseSet feedback fields
└── migrations/0004_sharing_feedback/
packages/shared/src/schemas/
├── content.ts                          # set status/notes/performed, column feedbackable, performed rules
├── program.ts                          # ProgramListItem relation/level/emails, access in ProgramContent
└── share.ts                            # shareInput, feedbackInput, ShareLevel, SetStatus (new)
apps/api/src/
├── lib/access/programAccess.ts         # role resolution and per-action checks (new)
├── modules/programs/                   # list with relations, access-aware load/save, merge (R5),
│                                       #   feedback route, copy route, copyProgram, exercise visibility
├── modules/shares/                     # create, replace, list, revoke (new)
├── modules/coaching/                   # endCoaching transaction (new)
├── modules/history/                    # assertOwned via programAccess
└── app.ts                              # mount shares and coaching routers
apps/web/src/
├── api/                                # shares, feedback, copy hooks; list shape
├── lib/draftReducer.ts                 # duplicateWeek/Day/Block, feedback fields, feedbackable flag
├── routes/ProgramList.tsx              # four tabs, per-tab empty states, delete only when OWNER
├── routes/ProgramDetail.tsx            # Share (owner, viewing mode), Copy, role-based Edit
└── components/
    ├── ShareDialog.tsx                 # email + level, current shares, revoke with confirmation (new)
    ├── SetStatusCell.tsx               # status select and set notes (new)
    ├── SetTable.tsx                    # Status first column, performed values, viewing-mode feedback
    ├── ColumnDialog.tsx                # feedbackable checkbox
    └── WeekView.tsx, DayCard.tsx, BlockCard.tsx   # duplicate buttons in editing mode
apps/api/tests/                         # access.test, shares.test, coaching.test, feedback.test,
                                        #   copy.test, list.test, migration and save updates
apps/web/tests/                         # tabs, share dialog, duplication, status cell tests
```

**Structure Decision**: keep the monorepo layout from 001. `shares` and `coaching` are modules
the constitution already lists.

## Delivery order

1. **Schema and shared schemas**: migration `0004`, enums, new fields, conversion of stored
   programs (research R13). Existing tests updated for the new snapshot shape.
2. **Access** (`programAccess`) and access-aware `GET`/`PUT`/delete/history, with a test per
   role and action (SC-002).
3. **Sharing** (US1): shares module, `copyProgram`, coached copies, copy route, exercise
   visibility, ending coaching; Share dialog and Copy button.
4. **List tabs** (US2): list relations, tabs, empty states.
5. **Set completion** (US4): status column, set notes, feedbackable columns, performed values,
   feedback route, `editVersion` merge and R-18 rules.
6. **Duplication** (US3): draft actions and buttons.

Duplication only needs step 1 and could go anywhere after it.

## Risks

- **R-18 bookkeeping** is the most error-prone part. Tests drive it with explicit `version`
  values for both orders (coach then trainee, trainee then coach) on the feedback route and the
  save route, and check the entry order and final value.
- **Merge on save**: a set matched by id gets stored feedback where the trainee changed it after
  the draft's version. A set the coach duplicated has a new id, so it starts Pending as
  intended.
- **Upgrade entries**: every program gets one conversion entry because the snapshot shape
  changes. Drafts opened before the upgrade get 409 once (the conversion bumps `editVersion`).
- **Email lookup** tells an owner whether an address has an account (research R12). This is
  accepted, because only logged-in owners can try it.
- **Stale pages after revoke**: a recipient's open page is not pushed an update; their next
  request returns 404 and the page shows "You no longer have access to this program."

## Complexity Tracking

No violations.
