<!--
Sync Impact Report
- Version change: 1.1.0 → 1.2.0 (MINOR: materially expands technology and structure guidance)
- Modified principles: none
- Modified sections:
  - Technology Stack: `@finegym/fitness-calc` is also a `packages/shared` dependency, used for
    unit conversion in `packages/shared/src/schemas/units.ts`
  - Folder responsibilities: `apps/api/src/lib/calc` no longer owns unit conversion;
    `packages/shared/src/schemas/units.ts` added as the single conversion module
- Added sections: none
- Removed sections: none
- Rationale: 004 plan, Complexity Tracking. Display units are a per-viewer, device-only choice,
  so the browser converts every value; the library rule requires its conversions be used, and one
  shared wrapper avoids two copies drifting
- Follow-up: root CONSTITUTION.md may need the same change (not edited by this command); remove
  the TODO.md entry for this amendment
- Deferred TODOs: none
-->
# pwr-bldr Constitution

pwr-bldr is a web application that lets coaches and people training in general share programs
and notes to track progress in physical training, across performance metrics such as strength,
cardio, VO2max, power, speed and any other measure of physical performance.

## Core Principles

### I. Single Docker Compose Orchestration (NON-NEGOTIABLE)
The entire system MUST be orchestrable as a single Docker Compose solution for development
testing. Nothing outside it may be required to run (R-01). The Compose file lives in `docker/`.

### II. Program Ownership and Permissions
Programs are owned, copied and shared under strict rules: assignment creates an independent
coach-owned copy with no propagation in either direction (R-02); owners have full edit
permission (R-03); trainees may edit only feedbackable fields and create notes (R-04); coaches
can see the trainee's copy (R-05); shares carry exactly one of three permission levels (R-06);
hub copies grant the copier full permissions (R-07).

### III. Auditability and Logical Deletion
Every program edit MUST be recorded in a hash-chained history that never destroys earlier
states (R-08). Accounts and programs MUST only be deleted logically (R-10). Coaching ends and
coach account deletion MUST transfer ownership to the trainee in one transaction (R-09).

### IV. Data Integrity, Identity and Privacy
Emails are unique across all accounts (R-14). Duplicate hub publishing is rejected by content
hash (R-17). Program unit systems are converted before library formulas run (R-11). Aggregated
data MUST NOT leave the system until a legally reviewed rule is added here (R-12).

### V. Idempotent Background Work
Every background job MUST carry a unique key of job type plus aggregated period, and a job
whose key already exists MUST NOT be queued or run again (R-19).

## Domain Rules and Business Logic

These rules are immutable. The AI agent MUST follow them strictly.

| ID | Rule | Enforcement point | Testable |
|---|---|---|---|
| R-01 | Under no circumstances may any part of the system require anything outside a single Docker Compose setup to run for development testing. | `docker/docker-compose.yml` | yes |
| R-02 | Assigning a program to a trainee must create an independent copy owned by the coach. The coach's original is a template. Neither may ever propagate later changes to the other. | Service layer | yes |
| R-03 | The owner of a program must always have full edit permission over every field, including feedbackable fields and performed values, whether or not the program is used for coaching. | Service layer | yes |
| R-04 | On a coach-owned copy, a trainee may edit only the fields the coach marked feedbackable, and may create notes. Under no circumstances may a trainee alter its structure. | Service layer with Zod validation | yes |
| R-05 | While a coach owns a copy, the coach must be able to see the trainee's copy, its feedbackable fields and its notes. | Service layer (query scoping) | yes |
| R-06 | A shared program must carry exactly one of three permission levels: trainee permissions, full permissions, or view and copy only. | Service layer and DB enum | yes |
| R-07 | A published hub program may be copied into any user's catalog, and the copier must receive full permissions on the copy. | Service layer | yes |
| R-08 | Every edit to a program, including performed values, must be recorded in a program-level history. Every history entry must carry a unique chained hash computed from the content fields, the owner and the previous hash. The first entry has no previous hash. Earlier states must never be destroyed. | Service layer and DB history table | yes |
| R-09 | When coaching ends or the coach's account is deleted, the trainee must become owner of the copy with full permissions, and the coach must lose access to it. Published programs must remain in the hub. | Service layer, in one DB transaction | yes |
| R-10 | Deletion of accounts and programs must be logical only. No account or program row may ever be physically removed. The data of a logically deleted trainee must remain stored on that trainee's account. | DB schema (soft-delete field) and service layer | yes |
| R-11 | Programs must carry their own unit system (imperial or metric). Values must be converted correctly before being passed to library formulas. | Service layer (`apps/api/src/lib/calc`) | yes |
| R-12 | Aggregated data must never be sold, shared or exposed outside the system until a legally reviewed rule is added to this constitution. | API and worker (no export or transfer path) | no |
| R-13 | While a trainee's account is logically deleted, their coach must still see the copy the trainee owns, and the UI must show a persistent notice bar at the top of the screen saying so. | Service layer and UI guard | yes |
| R-14 | An account email must be unique across all accounts, logically deleted ones included. Registration with an email that already exists must be rejected. This rule must be revisited when the authentication system is extended. | Service layer and DB unique constraint | yes |
| R-15 | Multiple coach-trainee links are permitted. Every link must reference the program it concerns. | DB (required program reference) | yes |
| R-16 | Sharing a program again to the same user must be allowed, and the newest permission level must replace the previous one. | Service layer | yes |
| R-17 | A user must never publish to the hub a program identical to one they already published. Identity is decided by a content hash computed from the content fields and the owner only, never from history. The user must be notified that this exact program was already published by them. | Service layer (`apps/api/src/lib/hash`) | yes |
| R-18 | When a coach and a trainee edit the same field of a copy at the same time, the coach's edit must be applied first and the trainee's second, so the trainee's value is the final value. Both edits must be recorded as separate history entries in that order. | Service layer | yes |
| R-19 | Every background job must carry a unique key made of the job type plus the period it aggregates. A job whose key already exists must never be queued or run a second time. | Worker and DB (Agenda Postgres backend) | yes |

## Technology Stack

- **Frontend / UI:** React with Vite, web only. UI components come from shadcn/ui, styled with
  Tailwind CSS. The default theme is dark. Routing uses React Router. TanStack Query is
  permitted for server state and is not required.
- **Backend:** Node.js with an Express API. `@finegym/fitness-calc` is installed as an API
  dependency and MUST be used for every calculation it supports.
- **Shared calculation library:** `@finegym/fitness-calc` is also a dependency of
  `packages/shared`, used only for unit conversion in `packages/shared/src/schemas/units.ts`, so
  the API and the web convert through the same code. Every conversion it supports MUST go through
  it; hand-written conversion factors for those units MUST NOT be used.
- **Database:** PostgreSQL, run from the Docker Hub container image. Prisma is the ORM and
  manages code-first schema and migrations.
- **Worker jobs:** Agenda with `@agendajs/postgres-backend`, running in a separate worker app.
  Jobs aggregate exercise trends.
- **Language:** TypeScript for all code, in strict mode. Zod validates all external input.
- **Monorepo tooling:** pnpm workspaces. No build orchestrator is used.
- **Authentication:** Email and password.
- **File storage:** Local files only, in the `/uploads` directory of the server. The directory and
  its persistence MUST be provided by the Docker Compose setup (R-01). Cloud storage and other
  external storage services MUST NOT be used.
- **Container orchestration:** Docker Compose.

## Code Structure and Style

### Structure
```
.
├── apps
│   ├── api
│   │   ├── src
│   │   │   ├── lib
│   │   │   │   ├── calc
│   │   │   │   └── hash
│   │   │   ├── middleware
│   │   │   └── modules
│   │   │       ├── coaching
│   │   │       ├── history
│   │   │       ├── hub
│   │   │       ├── notes
│   │   │       ├── programs
│   │   │       ├── shares
│   │   │       └── users
│   │   └── tests
│   ├── web
│   │   ├── src
│   │   │   ├── api
│   │   │   ├── components
│   │   │   ├── lib
│   │   │   └── routes
│   │   └── tests
│   └── worker
│       ├── src
│       │   └── jobs
│       └── tests
├── docker
├── packages
│   └── shared
│       ├── src
│       │   ├── schemas
│       │   └── uniqueJobKey
│       └── tests
└── prisma
    ├── generated
    └── migrations
```

### Folder responsibilities
- `apps/api/src/lib`: Functions grouped for specific use outside the regular architectural code
  (routes, service, schema).
- `apps/api/src/lib/calc`: Calculation logic built on `@finegym/fitness-calc`. Unit conversion
  is not defined here; it comes from `packages/shared/src/schemas/units.ts`.
- `apps/api/src/lib/hash`: Hash processing for history entries and duplicate-publish checks.
- `apps/api/src/middleware`: Functions that run before route handlers, such as auth context and
  logging.
- `apps/api/src/modules`: Entities and their logic, separated by logical layer (routes, service,
  schema). The modules are `users`, `programs`, `coaching`, `shares`, `hub`, `notes` and
  `history`.
- `apps/web/src/api`: The web app's client code for calling the backend.
- `apps/web/src/components`: UI components such as lists, tables and cards, plus layout wrappers.
- `apps/web/src/lib`: General utilities used across the web app, including error codes and
  messages.
- `apps/web/src/routes`: Page React components, which are the general layout of a page.
- `apps/worker/src/jobs`: Job definitions and logic for each scheduled procedure.
- `packages/shared`: Code shared by several or all apps, plus its tests (unit, integration and
  others).
- `packages/shared/src/schemas`: The Zod schemas used to validate user input.
- `packages/shared/src/schemas/units.ts`: The single place where values cross unit systems (R-11):
  unit schemas and conversions built on `@finegym/fitness-calc`, used by the API and the web.
- `packages/shared/src/uniqueJobKey`: The logic that builds the unique key for each background
  job.
- `docker`: The Docker Compose file that runs the project.
- `prisma`: `schema.prisma`, the generated client, and the migrations for each SDD iteration.
  Files in `prisma/generated` MUST NOT be edited by hand.

### Style
- **Naming:** Functions and variables use camelCase. Types and interfaces use PascalCase.
- **Paradigm:** Functions take precedence over classes. Classes are used only where required.
- **Module conventions:** Every API module contains exactly `routes.ts`, `service.ts` and
  `schema.ts`. A module's `schema.ts` only re-exports schemas and types from `packages/shared`
  and holds no logic of its own.

## Error Handling and Validation

### UI
- Technical errors MUST be translated into user-friendly messages chosen from the HTTP status
  code and the action the user attempted.
- Stack traces, raw errors and database messages MUST NOT reach the user.
- Unexpected failures MUST show a friendly message such as "Oops! Something happened, try again
  later?".

### Backend
- Failure classes map to HTTP status codes: 400 invalid input, 401 unauthorized, 403 forbidden,
  404 not found, 409 conflict, 500 unexpected failure.
- Error messages MUST be user-friendly and contextually accurate to the action attempted. The
  response shape is not fixed.
- Validation MUST run in the API and in the web forms, using the Zod schemas in
  `packages/shared`.

### Worker
- A failed job MUST be retried with exponential backoff, starting at 200 ms and doubling after
  each failure, for 10 attempts in total.
- Every failure MUST be logged.
- A job that fails its tenth attempt MUST remain failed. No further action is taken.

## AI Agent Behavior (SDD Rules)

- **Zero Shadow Code:** Build strictly what is documented in `spec.md`. Do not add "just in
  case" features.
- **Source of Truth:** If a user instruction contradicts this constitution, or if you detect a
  logic flaw, stop. Warn about the problem and request that `spec.md` be updated before touching
  the source code.

## Governance

This constitution supersedes all other practices. The domain rules R-01 to R-19 are immutable
for AI agents: they MUST NOT be altered, relaxed or worked around by implementation work.

- **Amendments:** Changes MUST be made by editing this document with a stated rationale, and any
  affected `spec.md`, plans and tasks MUST be updated before source code changes.
- **Versioning:** Semantic versioning. MAJOR for removing or redefining a rule or principle,
  MINOR for adding a rule, principle or section or materially expanding guidance, PATCH for
  clarifications and wording.
- **Compliance review:** Every plan, task list and code review MUST verify compliance with the
  domain rules. Rules marked testable MUST be covered by tests; R-12 is verified by review.
- **Pending revisits:** R-12 awaits a legally reviewed rule; R-14 MUST be revisited when the
  authentication system is extended.

**Version**: 1.2.0 | **Ratified**: 2026-12-15 | **Last Amended**: 2026-12-17
