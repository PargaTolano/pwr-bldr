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
can see the trainee's copy (R-05); shares carry exactly one of three permission levels, none of
which allows copying a private program (R-06); copies of public programs grant the copier full
permissions (R-07).

### III. Auditability and Logical Deletion
Every program edit MUST be recorded in a hash-chained history that never destroys earlier
states (R-08). Accounts and programs MUST only be deleted logically (R-10). Coaching ends when
the coach or the trainee ends it or deletes their account, and MUST transfer ownership to the
trainee in one transaction (R-09).

### IV. Data Integrity, Identity and Privacy
Emails are unique across all accounts (R-14). Duplicate hub publishing is rejected by content
hash (R-17). Program unit systems are converted before library formulas run (R-11). Aggregated
data MUST NOT leave the system until a legally reviewed rule is added here (R-12).

### V. Idempotent Background Work
Every background job MUST carry a unique key of job type plus aggregated period, and a job
whose key already exists MUST NOT be queued or run again (R-19).

### VI. The Design File Governs UI and UX (NON-NEGOTIABLE)
The design file `pwr-bldr-ux.figcraft` and the Design System section of this constitution are the
authority on how the product looks and how people interact with it. They override every earlier UI
or UX statement in any spec, plan, research note, contract, task list or design note. UI work MUST
be compared against the drawn frames and components before it is reported as done; passing tests
alone do not show that a screen matches.

This override covers presentation and interaction only. It MUST NOT remove or weaken a domain rule
(for example the R-13 notice), a permission, a validation or data a specification requires. A
control drawn in the design with no specified behaviour MUST NOT be built until a `spec.md`
describes it.

Rationale: per-feature specifications restated the design in their own words and the app drifted
away from it.

## Domain Rules and Business Logic

These rules are immutable. The AI agent MUST follow them strictly.

| ID | Rule | Enforcement point | Testable |
|---|---|---|---|
| R-01 | Under no circumstances may any part of the system require anything outside a single Docker Compose setup to run for development testing. | `docker/docker-compose.yml` | yes |
| R-02 | Assigning a program to a trainee must create an independent copy owned by the coach. The coach's original is a template. Neither may ever propagate later changes to the other. | Service layer | yes |
| R-03 | The owner of a program must always have full edit permission over every field, including feedbackable fields and performed values, whether or not the program is used for coaching. | Service layer | yes |
| R-04 | On a coach-owned copy, a trainee may edit only the fields the coach marked feedbackable, and may create notes. Under no circumstances may a trainee alter its structure. | Service layer with Zod validation | yes |
| R-05 | While a coach owns a copy, the coach must be able to see the trainee's copy, its feedbackable fields and its notes. | Service layer (query scoping) | yes |
| R-06 | A shared program must carry exactly one of three permission levels: trainee permissions, full permissions, or view and copy only. No level allows copying a private program: only its owner may copy it. | Service layer and DB enum | yes |
| R-07 | A published hub program is a program with public visibility. Public means visible to any user with an active session, never to visitors without one. A published hub program may be copied into any user's catalog, and the copier must receive full permissions on the copy. | Service layer | yes |
| R-08 | Every edit to a program, including performed values, must be recorded in a program-level history. Every history entry must carry a unique chained hash computed from the program's id, the content fields, the owner and the previous hash. The first entry has no previous hash. Earlier states must never be destroyed. Exception: the upgrade that adds the program's id must recalculate every existing hash once, changing nothing else, and must stop without changing anything if any history does not pass its check beforehand. | Service layer, DB history table and that upgrade | yes |
| R-09 | Coaching ends when the coach ends it, the trainee ends it, the coach's account is deleted or the trainee's account is deleted. In every case the trainee must become owner of the copy with full permissions. The coach must lose access to it, except when it ended because the trainee's account was deleted, where R-13 applies. Published programs must remain in the hub. | Service layer, in one DB transaction | yes |
| R-10 | Deletion of accounts and programs must be logical only. No account or program row may ever be physically removed. The data of a logically deleted trainee must remain stored on that trainee's account. | DB schema (soft-delete field) and service layer | yes |
| R-11 | Programs must carry their own unit system (imperial or metric). Values must be converted correctly before being passed to library formulas. | Service layer (`apps/api/src/lib/calc`) | yes |
| R-12 | Aggregated data must never be sold, shared or exposed outside the system until a legally reviewed rule is added to this constitution. | API and worker (no export or transfer path) | no |
| R-13 | While a trainee's account is logically deleted, the coach whose coaching ended because of that deletion must still see the copy the trainee owns, read only and without being able to copy it, and the UI must show a persistent notice bar at the top of the screen saying so. | Service layer and UI guard | yes |
| R-14 | An account email must be unique across all accounts, logically deleted ones included. Registration with an email that already exists must be rejected, whether it is made with email and password or by creating an account through Google sign-in. Changing an account's email to one that belongs to any other account must be rejected in the same way. | Service layer and DB unique constraint | yes |
| R-15 | Multiple coach-trainee links are permitted. Every link must reference the program it concerns. | DB (required program reference) | yes |
| R-16 | Sharing a program again to the same user must be allowed, and the newest permission level must replace the previous one. Exception: while a user is coached on a copy, sharing that copy with them at full or view and copy only permissions must be refused, because it would end coaching without transferring the copy (R-09) or let the trainee alter its structure (R-04). Sharing it with them at trainee level again must be allowed and must leave that coaching unchanged. | Service layer | yes |
| R-17 | A user must never publish to the hub a program identical to one they already published. Identity is decided by a content hash computed from the content fields and the owner only, never from history. The user must be notified that this exact program was already published by them. | Service layer (`apps/api/src/lib/hash`) | yes |
| R-18 | When a coach and a trainee edit the same field of a copy at the same time, the coach's edit must be applied first and the trainee's second, so the trainee's value is the final value. Both edits must be recorded as separate history entries in that order. | Service layer | yes |
| R-19 | Every background job must carry a unique key made of the job type plus the period it aggregates. A job whose key already exists must never be queued or run a second time. | Worker and DB (Agenda Postgres backend) | yes |

## Technology Stack

- **Frontend / UI:** React with Vite, web only. UI components come from shadcn/ui, styled with
  Tailwind CSS. Dark is the only theme (see Design System). Routing uses React Router. TanStack Query is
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
- **Authentication:** Supabase Auth, used only for authentication. Email and password MUST be
  enabled by default and MUST work without any external account or configuration. Google sign-in
  is the only other sign-in method; it needs external credentials, so the system MUST keep
  working when they are not configured. For development testing, Supabase Auth MUST run inside the
  Docker Compose setup (R-01). Programs, permissions, profiles and files MUST NOT be moved to
  Supabase; they stay in the API, its database and `/uploads`.
- **File storage:** Local files only, in the `/uploads` directory of the server. The directory and
  its persistence MUST be provided by the Docker Compose setup (R-01). Cloud storage and other
  external storage services MUST NOT be used.
- **Container orchestration:** Docker Compose.

## Design System

Values are taken from `pwr-bldr-ux.figcraft`. If the file itself disagrees, this order applies:
variables and text styles, then components, then screen frames, then its guidelines note. If this
section disagrees with the file, the file wins and this section MUST be amended.

### Colour
Colours MUST be used through semantic tokens. Components MUST NOT contain literal colour values.

| Token | Value | Use |
|---|---|---|
| background | `#06080A` | page |
| surface-sunken | `#08151F` | sidenav, mobile top bar, inputs, week cards, table header, dialog footer |
| surface | `#0A2233` | day and exercise cards, table rows, 1RM panel, dialogs |
| surface-raised | `#0C3046` | menus, secondary buttons, hovered rows, neutral pills, tags |
| border / accent | `#0F405E` | borders, dividers, inputs, menu hover, day-type pill |
| text | `#F4F5F7` | primary text |
| text-muted | `#B4BBC4` | secondary text, column labels, placeholders, idle icons |
| primary / success / focus | `#0FBF9B` | primary action, link-style action, completed, focus |
| primary-hover | `#6ED0B4` | hovered primary |
| on-primary | `#06080A` | text and icons on primary |
| secondary | `#0F6A64` | secondary brand colour |
| warning | `#E0A23C` | attempted, failure reason |
| danger | `#E0505E` | destructive actions, errors, missed |
| info | `#41AAEF` | information |
| success-subtle | `#0FBF9B` at 14% | completed pill, selected chip |
| warning-subtle | `#E0A23C` at 16% | attempted pill |
| danger-subtle | `#E0505E` at 16% | destructive button, missed pill, field in error |

### Typography
Inter for all text. JetBrains Mono for numbers in set tables, set numbers, 1RM values and the
count summaries in card headers. Each text element MUST use one of these styles (size/line, weight):

| Style | Spec | Used for |
|---|---|---|
| Display | 32/40, 600, -1% | largest headings |
| Heading 1 | 28/36, 600, -1% | page title |
| Heading 2 | 22/28, 600 | week name |
| Heading 3 | 16/24, 600 | day, block, panel and dialog titles |
| Body large | 16/24, 400 | long reading text |
| Body | 14/20, 400 | default text, inputs, menu items |
| Body strong | 14/20, 600 | exercise name, product name |
| Label | 13/16, 500 | buttons, field labels |
| Body small | 12/16, 400 | hints, notes |
| Caption | 11/16, 500, +4% | column labels, pills, tags, eyebrows |
| Code | 13/20, 400, mono, tabular | numeric values and summaries |

### Shape, spacing and icons
- Spacing uses only 4, 8, 12, 16, 20, 24, 32, 40, 48 and 64 px (2 and 6 px inside pills and
  segmented controls, as drawn).
- Radius: 4 px for cell inputs, icon buttons, menu items, checkboxes and small tags; 8 px for
  buttons, inputs, menus and exercise cards; 12 px for week cards, panels, tables and dialogs;
  full for pills, chips and toggles.
- Borders are 1 px. A focused text, search or cell input has a 2 px primary border.
- Surfaces are flat. Only menus and dialogs cast a shadow: `0 12px 28px -6px` at
  `rgba(15, 23, 42, 0.055)`.
- Icons are Lucide outline, 16 px with a 1.5 px stroke. Emoji MUST NOT be used.

### Components
UI MUST be built from these shared components, each defined once. A screen MUST NOT restyle one
locally. shadcn/ui parts MUST be restyled to match.

- **Button**: 32 px high, 12 px side padding, 8 px icon gap, Label text. Primary (primary fill),
  Secondary (surface-raised with border), Ghost (no fill, primary text), Danger (danger-subtle
  fill, danger text). A view has at most one Primary action per header or footer.
- **Icon button**: 28 px square, muted icon. Delete on a card is an icon button.
- **Text, select and search fields**: surface-sunken with border; 36 px high (search 40 px);
  Label above in Label style, 8 px gap.
- **Cell input**: 28 px high, mono, right-aligned. States: default, empty (muted dash), focus,
  error, read only (no fill or border).
- **Status pill**: 20 px high, Caption text, icon plus word. Completed (success), Pending
  (neutral with dot), Attempted (warning), Missed (danger). Status MUST NOT rely on colour alone.
- **Menus**: surface-raised with border and shadow, 4 px padding, 32 px items, hover in accent,
  check mark on the selected item, Caption heading.
- **Cards**: Week, Day, Block and Exercise are collapsible cards that nest in that order. Header
  heights: week 64, day 56, block 48 (with a 3×18 px primary accent bar, no card fill of its
  own), exercise 52 px. A header holds chevron, drag handle, name, mono summary, progress pill
  and actions.
- **Set table**: sets are always a table. 32 px header with Caption labels ("Done" columns in
  primary), 48 px rows, numeric columns right-aligned. A failure reason is a full-width row
  under its set with a warning-bordered textarea.
- **Dialog**: 560 px wide (540 px for short forms), radius 12 px. Header with Heading 3 title and
  close button (20 px top, 24 px left), body with 24 px side padding, footer on surface-sunken
  with 16×24 px padding holding Ghost Cancel then Primary, right-aligned.
- **Nav item**: 44 px high, radius 8 px, 12 px side padding, 8 px gap, 16 px icon and Body
  label. Default: no fill, text-muted label. Selected: surface-raised fill, text label. The
  selected item marks the current section.
- **Sidenav**: 216 px wide, surface-sunken with a 1 px right border, 16×12 px padding. At the
  top, the product mark and name (24 px row), then the nav items 4 px apart, 16 px below the
  product row. The session bar is pinned to the bottom.
- **Session bar**: 1 px top border, 12 px top padding, 12 px gap. A 40 px profile row (36 px
  round profile picture on secondary with initials in Label, then handle in Body strong and email
  in Caption, text-muted), then a full-width Secondary Log out button, 44 px high, whose icon is
  in the danger colour.
- **Mobile top bar**: 56 px, surface-sunken with a bottom border, 8 px left and 16 px right
  padding. It holds a 44 px menu button, the product mark and name, a "/" and the section name
  in text-muted.
- **Others, as drawn**: segmented filter, data table, 1RM pill, chip, checkbox, toggle, notes
  field with character count, exercise option row.

Screens and states not drawn (for example sign-in, share, confirmations, toasts, empty, loading
and error states) MUST be composed only from these components and tokens.

### Layout
- Navigation: every authenticated screen has the sidenav. Sign in and sign up do not. There is
  no desktop top bar; Log out lives in the session bar.
- Desktop, drawn at 1440 px: the sidenav is a full-height rail on the left that stays in view
  while the page scrolls. The content area beside it has 24 px side padding (1176 px content), 32
  px above, 64 px below and 24 px between sections.
- Mobile, drawn at 390 px: the mobile top bar is at the top. Its menu button opens the sidenav
  as a 280 px drawer from the left, over a black scrim at about 64% opacity. Content has 16 px
  side padding, 24 px above, 32 px below and 16 px between sections.
- The R-13 deleted-trainee notice stays at the top of the content area, above the page header.
- Page header: eyebrow or title with summary on the left, actions on the right, bottom-aligned;
  stacked on mobile.
- On mobile, header buttons stretch to share the row, block and week actions become icons only,
  table rows of the program list become stacked cards, and a set table scrolls inside its own
  card. The page MUST NOT scroll sideways.

### Voice and accessibility
- UI copy is English, direct and terse, with action verbs ("Save changes", "Add set").
- Target WCAG AA: 4.5:1 for text, 3:1 for large text and controls. The drawn colours prevail
  where they miss it; see Pending revisits.
- On touch devices every control MUST have a hit area of at least 44×44 px. The drawn visual
  size stays; only the hit area grows.
- Every control MUST be usable by keyboard, show a visible focus state and have an accessible
  name.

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
  404 not found, 409 conflict, 429 too many attempts, 500 unexpected failure.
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
On UI and UX, Principle VI and the Design System prevail over every other project document.

- **Amendments:** Changes MUST be made by editing this document with a stated rationale, and any
  affected `spec.md`, plans and tasks MUST be updated before source code changes.
- **Versioning:** Semantic versioning. MAJOR for removing or redefining a rule or principle,
  MINOR for adding a rule, principle or section or materially expanding guidance, PATCH for
  clarifications and wording.
- **Compliance review:** Every plan, task list and code review MUST verify compliance with the
  domain rules. Rules marked testable MUST be covered by tests; R-12 is verified by review. UI
  changes MUST also be checked against the design frames at 1440 and 390 px.
- **3.0.0 (2026-12-24):** R-16 gained an exception for a trainee's own coached copy. Replacing the
  level there contradicted R-04 and R-09.
- **3.1.0 (2026-12-24):** Merged the account amendments (1.5.0 on their branch): authentication by
  Supabase Auth, and R-14 also covers Google sign-in and email changes.
- **3.2.0 (2026-12-27):** Added status 429 to the backend failure classes, so that "wait and try
  again" can be told apart from invalid input (008 FR-069).
- **4.0.0 (2026-12-27):** R-08 adds the program's id to the history hash and allows one
  recalculation of the existing hashes. Without the id, two identical programs of one owner could
  get the same hash, so creating or copying the second one failed (009 FR-013a, FR-013b).
- **Pending revisits:** R-12 awaits a legally reviewed rule. Two drawn colour pairs miss WCAG AA (danger text on
  danger-subtle, about 3.7:1; border against surfaces, about 1.5:1) and MUST be revisited in the
  design file. Its guidelines note also names other warning and info colours (`#D97706`,
  `#0284C7`) than its variables; the variables apply until the note is corrected.

**Version**: 4.0.0 | **Ratified**: 2026-12-15 | **Last Amended**: 2026-12-27
