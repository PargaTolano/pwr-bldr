# Quickstart: Validate Feature 007

Everything runs in Docker Compose (R-01). Commands are run from the repository root.

## 1. Tests

```bash
pnpm test        # shared, api and web suites
pnpm typecheck
```

Expected to pass, including the new ones:

- `apps/api/tests/performedAt.test.ts`: the transitions in [data-model](data-model.md#exerciseset-changed)
  on both write paths, copies reset to null, history snapshots unchanged.
- `apps/api/tests/backfillPerformedAt.test.ts`: dates taken from history, idempotent.
- `apps/api/tests/progressCalc.test.ts`: research R9 rules on a hand-calculated fixture (FR-008
  fallback, 1–20 rep 1RM, empty periods, partial period, previous window, All).
- `apps/api/tests/progressAccess.test.ts`: own scope excludes coached copies and shared programs;
  coach scope only their programs; non-coach and other coach get 404; after coaching ends the
  sets move to the trainee (SC-007).
- `apps/api/tests/trainees.test.ts`: counts, order, 7/14-day and 4-week rules, deleted trainee.
- `apps/web/tests/sidenav.test.tsx`, `progressDashboard.test.tsx`, `traineeList.test.tsx`, `traineeProgress.test.tsx`: links, highlight,
  drawer focus, filters, invalid window, empty states, "—", mobile table columns, search.

## 2. Manual run

```bash
docker compose -f docker/docker-compose.yml up --build
```

Open `http://localhost:5173`, sign up two users A and B. As A, create a program with Bench Press
(Reps, Weight, RPE), share it to B with trainee permissions. As B, mark sets Completed and
Attempted on different days.

| Check | Expected |
|---|---|
| B → Progress | Bench Press listed; header counts match the marked sets |
| B, clear a performed weight on a Completed set | that set counts its planned weight |
| A → sidenav | "Trainees" shown; B listed with last session and "% done" |
| A → B | B's dashboard, "All trainees" back, Trainees highlighted |
| A → Progress | B's sets not counted (coached copy) |
| C (no coaching) → `/trainees/<B id>` | "Trainee not found." |
| From after To | "From must be before To" on From |
| 390 px wide | top bar with menu button; drawer opens and traps focus |
| Program screens | every action still works; Log out in the session bar |

## 3. Visual check

```bash
pnpm visual:007
```

Runs the 007 suite in its own Compose project and database, clock fixed to 2026-12-20 (UTC).
Writes `specs/007-trainee-progress-dashboard/frames/report.md` with one section per frame from
[contracts/ui.md](contracts/ui.md#visual-check-feature-007) and the audit. Exit code 0 only when
every difference is fixed or listed in the 007 accepted list.

Before the screens exist (first task), the same command must fail on every frame.

Then the design owner reviews `frames/*` side by side and accepts each new screen (SC-008).
