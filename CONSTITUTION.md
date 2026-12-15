# Project Constitution: pwr-bldr

## 1. Project Nature
pwr-bldr is a web application that lets coaches and people training in general share programs and notes to track progress in physical training, across performance metrics such as strength, cardio, VO2max, power, speed and any other measure of physical performance. The headline rule is that the entire system must be orchestrable as a single Docker Compose solution for development testing (R-01).

## 2. Tech Stack (Implementation Rules)
- **Frontend / UI:** React with Vite, web only. UI components come from shadcn/ui, styled with Tailwind CSS. The default theme is dark. Routing uses React Router. TanStack Query is permitted for server state and is not required.
- **Backend:** Node.js with an Express API. `@finegym/fitness-calc` is installed as an API dependency and must be used for every calculation it supports.
- **Database:** PostgreSQL, run from the Docker Hub container image. Prisma is the ORM and manages code-first schema and migrations.
- **Worker jobs:** Agenda with `@agendajs/postgres-backend`, running in a separate worker app. Jobs aggregate exercise trends.
- **Language:** TypeScript for all code, in strict mode. Zod validates all external input.
- **Monorepo tooling:** pnpm workspaces. No build orchestrator is used.
- **Authentication:** Email and password.
- **File storage:** None.
- **Container orchestration:** Docker Compose.

## 3. Domain Rules and Business Logic
These rules are immutable. The AI agent must follow them strictly.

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

## 4. Code Structure and Style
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
- `apps/api/src/lib`: Functions grouped for specific use outside the regular architectural code (routes, service, schema).
- `apps/api/src/lib/calc`: Calculation logic, including unit conversion, built on `@finegym/fitness-calc`.
- `apps/api/src/lib/hash`: Hash processing for history entries and duplicate-publish checks.
- `apps/api/src/middleware`: Functions that run before route handlers, such as auth context and logging.
- `apps/api/src/modules`: Entities and their logic, separated by logical layer (routes, service, schema). The modules are `users`, `programs`, `coaching`, `shares`, `hub`, `notes` and `history`.
- `apps/web/src/api`: The web app's client code for calling the backend.
- `apps/web/src/components`: UI components such as lists, tables and cards, plus layout wrappers.
- `apps/web/src/lib`: General utilities used across the web app, including error codes and messages.
- `apps/web/src/routes`: Page React components, which are the general layout of a page.
- `apps/worker/src/jobs`: Job definitions and logic for each scheduled procedure.
- `packages/shared`: Code shared by several or all apps, plus its tests (unit, integration and others).
- `packages/shared/src/schemas`: The Zod schemas used to validate user input.
- `packages/shared/src/uniqueJobKey`: The logic that builds the unique key for each background job.
- `docker`: The Docker Compose file that runs the project.
- `prisma`: `schema.prisma`, the generated client, and the migrations for each SDD iteration. Files in `prisma/generated` must never be edited by hand.

### Style
- **Naming:** Functions and variables use camelCase. Types and interfaces use PascalCase.
- **Paradigm:** Functions take precedence over classes. Classes are used only where required.
- **Module conventions:** Every API module contains exactly `routes.ts`, `service.ts` and `schema.ts`. A module's `schema.ts` only re-exports schemas and types from `packages/shared` and holds no logic of its own.

## 5. Error Handling and Validation
### UI
- Technical errors must be translated into user-friendly messages chosen from the HTTP status code and the action the user attempted.
- Stack traces, raw errors and database messages must never reach the user.
- Unexpected failures must show a friendly message such as "Oops! Something happened, try again later?".
### Backend
- Failure classes map to HTTP status codes: 400 invalid input, 401 unauthorized, 403 forbidden, 404 not found, 409 conflict, 500 unexpected failure.
- Error messages must be user-friendly and contextually accurate to the action attempted. The response shape is not fixed.
- Validation must run in the API and in the web forms, using the Zod schemas in `packages/shared`.
### Worker
- A failed job must be retried with exponential backoff, starting at 200 ms and doubling after each failure, for 10 attempts in total.
- Every failure must be logged.
- A job that fails its tenth attempt must remain failed. No further action is taken.

## 6. AI Agent Behavior (SDD Rules)
- **Zero Shadow Code:** Build strictly what is documented in `spec.md`. Do not add "just in case" features.
- **Source of Truth:** If a user instruction contradicts this constitution, or if you detect a logic flaw, stop. Warn about the problem and request that `spec.md` be updated before touching the source code.
