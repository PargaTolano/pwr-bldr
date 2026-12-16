# Quickstart & Validation: Program Builder Core

This guide shows how to run the feature and prove it works end to end. Details are in [contracts/api.md](./contracts/api.md) and [data-model.md](./data-model.md).

## Prerequisites

- Docker with Compose v2. Nothing else is needed (R-01).
- For running tests outside containers (optional): Node 22 LTS and pnpm 9.

## Run

```bash
docker compose -f docker/docker-compose.yml up --build
```

Services:
- `db`: PostgreSQL 17.
- `api`: Express on :3000. On start it runs `prisma migrate deploy`, then the idempotent exercise seed.
- `web`: Vite on :5173, proxying `/api` to `api`.

Open <http://localhost:5173>.

The first build downloads the pinned free-exercise-db commit (research R5). After that, nothing outside Compose is used at run time.

## Automated checks

```bash
docker compose -f docker/docker-compose.yml run --rm api pnpm -r test
```

The checks must pass in at least these areas:

| Area | Proves |
|---|---|
| `packages/shared/tests` schema tests | FR-019, FR-020, FR-020b, FR-021 to FR-026, and weekday ordering, enforced by the same schemas in both API and web |
| `apps/api/tests` calc unit tests | Working weight = % × 1RM within 0.1 (SC-005); the 1RM estimate equals the mean of the seven formulas; computed RPE is clamped to 1–10; equal results after imperial and metric conversion (R-11) |
| `apps/api/tests` hash unit tests | A first entry with a null `prevHash`; changing any snapshot field, the owner or `prevHash` changes the hash (R-08) |
| `apps/api/tests` integration (Supertest + Postgres) | Register, login and logout; duplicate email is 409, including a deleted account (R-14); every protected route is 401 without a session (SC-003); another user's program is 404 (SC-004); Save adds exactly one history entry and the chain verifies (SC-009); a stale `baseVersion` is 409; DELETE only sets `deletedAt` (R-10) |
| `apps/web/tests` (RTL) | Route guard redirects; the add-block dialog requires a title; RPE shows as `@8`; the unsaved-changes warning |

## Manual end-to-end walkthrough

1. **Auth (US1)**
   - Sign up as `a@example.com` / `password123`. You land on an empty program list.
   - Log out, then open `/programs`. You're sent to `/login`.
   - Log in with a wrong password. You see "Email or password is incorrect."
   - Sign up again with `A@example.com`. You see "This email is already in use."
2. **List (US2)**: create "Strength A" (metric), then "Hypertrophy B" (imperial). Both show Trainee "—" and Coach "—", with the newest first.
3. **Structure (US3)**
   - Open "Strength A" and switch to edit.
   - Add Week 1 with Day 1 (training) and Day 2 (rest), then Week 2.
   - On Day 1, add block "Main lift" with no description. Try a block with an empty title: you see an error on the title field.
   - Add a second block, delete it and confirm.
   - Click **Save**. Reload the page and check that the structure is still there.
4. **Table (US4)**
   - In "Main lift", add the columns Sets, Reps, %1RM (percentage), Weight (bound to %1RM) and RPE.
   - Try a second column named "reps". It's rejected because names must be unique.
   - Add a Barbell Squat row: 5 × 5 at 80%. Add another Barbell Squat row: it's rejected as a duplicate exercise.
   - Enter RPE 11 manually: it's rejected. Save is blocked while any field is invalid.
5. **1RM and calculations (US6)**
   - The Weight cell shows "1RM missing". Set the Barbell Squat 1RM from a rep max of 90 kg × 5. The estimate is 103.9 kg, the mean of the seven formulas.
   - Weight now shows 80% of the 1RM. Set RPE to computed: a whole-number `@N` appears.
   - Change the 1RM to 100 kg: Weight updates to 80.0 kg.
   - Save. Calling `GET /api/programs/:id/history/verify` returns `valid: true`.
6. **Exercise details (US5)**: click "Barbell Squat". A dialog shows the name, the instruction steps, two execution images and "Equipment: barbell". Search for "zzzz": you see "No exercises found".
7. **Unsaved changes**: edit any cell, then click the Programs link. A warning appears. Choose Discard and confirm: the last saved state is restored.
8. **Isolation**: log in as a second user and open the URL of "Strength A". You see "not found".

## Validation record (2026-12-15)

Run on a clean database volume with `docker compose -f docker/docker-compose.yml up --build`.

- Typecheck and tests inside the `api` container: 81 passed (shared 23, API 35, web 23).
- Walkthrough steps 1 to 8, scripted in headless Chromium: all checks passed.
- SC-006 exercise search: about 330 ms. SC-007 exercise dialog: about 100 ms. Both on a local machine.
- 887 exercises seeded from the pinned dataset commit.
