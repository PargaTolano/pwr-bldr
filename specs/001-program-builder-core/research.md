# Phase 0 Research: Program Builder Core

**Feature**: [spec.md](./spec.md) · **Plan**: [plan.md](./plan.md) · **Date**: 2026-12-15

The constitution fixes the main stack (React + Vite + shadcn/ui + Tailwind, Express, PostgreSQL + Prisma, Zod, TypeScript strict, pnpm workspaces, Docker Compose). This research settles what is left open by the spec and the constitution.

---

## R1. 1RM estimation from a rep max (FR-029)

**Decision**: Estimate 1RM as the **mean of the seven formulas** returned by `calculateAllFormulas(weight, reps)` from `@finegym/fitness-calc`, accepting integer reps from 1 to 20. Result rounded to 0.1 in the program's unit. Code lives in `apps/api/src/lib/calc`.

**Rationale**:
- The user asked for the rep-max formulas from `barbell-1rm-plate-kit`. That kit uses seven formulas (Epley, Brzycki, Lombardi, Lander, Mayhew, O'Conner, Wathan) and reports their average (`estimateAllFormulas(...).average`) for reps 1–20.
- `@finegym/fitness-calc` exposes the **same seven formulas** through `calculateAllFormulas`. A check gave 100 × 5 → epley 116.7, brzycki 112.5, lombardi 117.5, mayhew 119, oconner 112.5, wathan 116.6, lander 113.7, the same as the kit up to rounding.
- The constitution says `@finegym/fitness-calc` MUST be used for every calculation it supports. Using it to compute the kit's method (the average of seven formulas, reps 1–20) meets both the user's request and the constitution.
- The kit is **not published on npm** (registry returns 404). Pulling it in would mean depending on a git URL. Its formula set is identical, so it isn't needed.
- At high reps the formulas disagree widely (at 25 reps: 138 to 300). The kit's limit of 20 reps keeps the average meaningful.

**Alternatives considered**:
- *Depend on the kit from its git URL*: it duplicates `fitness-calc`, adds a dependency that isn't on npm, and conflicts with the constitution's "fitness-calc for everything it supports" rule.
- *Epley only (`calculateOneRepMax` default)*: simpler, but it isn't the kit's method that the user asked for.

## R2. Working weight from %1RM (FR-030)

**Decision**: `weight = round1(oneRepMax × percentage / 100)`, computed in the program's own unit. The 1RM is stored in that same unit, so no conversion is needed for this formula.

**Rationale**: `fitness-calc` has no function for an arbitrary percentage. `calculateOneRepMax().percentages` only lists fixed 50–100% steps in 5% increments, so it can't serve values like 82.5% or 105%. The multiplication sits in `lib/calc` next to the other formulas so there is one tested source.

**Alternatives considered**: Looking values up in `calculateOneRepMax().percentages` was rejected because it doesn't support arbitrary percentages.

## R3. Computed RPE from weight, reps and 1RM (FR-032)

**Decision**:
- `maxReps = estimateRepsAtWeight(oneRepMax, weight)` (`fitness-calc`, Epley).
- `rir = maxReps − reps`.
- `rpe = clamp(10 − rir, 1, 10)`, shown with the `@` prefix.
- Computed RPE is a whole number. Manually entered RPE allows half steps (FR-023).

**Rationale**: RPE ≈ 10 − RIR is the standard relationship, and `estimateRepsAtWeight` is the `fitness-calc` function made for this, so the constitution requires it. A check gave `estimateRepsAtWeight(120, 100) = 6`. It returns whole reps, so computed RPE is whole too; this is recorded as a known precision limit. Clamping to 1–10 matches the spec's edge case.

**Alternatives considered**: Reversing the kit's RTS RPE table, which gives half-step precision, was rejected for two reasons. It only covers RPE 6.5–10 and reps 1–10, so it would need a second method for anything outside that range. And it isn't a `fitness-calc` calculation.

## R4. Unit conversion (FR-033, R-11)

**Decision**:
- Every program stores all weights, including 1RMs, in its own unit (`IMPERIAL` → lbs, `METRIC` → kg).
- The formulas in R1–R3 don't depend on the unit (they are ratios), so they run directly on the program's unit with no conversion.
- `kgToLbs` and `lbsToKg` from `fitness-calc` are wrapped in `lib/calc/units.ts`. That wrapper is the single conversion point, used whenever a value must cross unit systems: converting a program's unit, and future formulas that need a specific unit.
- Changing a program's unit system converts every stored weight and 1RM in the same Save.

**Rationale**: This meets R-11 ("converted correctly before being passed to library formulas") without needless double conversion, which would add rounding drift. A unit test proves every formula gives the same result in both unit systems after conversion (SC-005).

## R5. Exercise catalog (FR-027, FR-028)

**Decision**:
- Pin `yuhonas/free-exercise-db` at commit `1970b4a8326c2e2f65d289aca7f9b7420fddf48e` (Unlicense, 800+ exercises).
- The API Docker image's build stage downloads that commit's tarball and keeps `dist/exercises.json` plus the `exercises/<id>/*.jpg` images.
- An idempotent seed upserts every exercise into the `Exercise` table: id, name, instructions[], images[], equipment, category, level, primary and secondary muscles.
- The API serves images read-only from the image's file system at `/api/exercise-images/<id>/<n>.jpg`.

**Rationale**:
- R-01 requires nothing outside Compose **at run time**. The data is pulled at build time, like npm packages, then served locally.
- Storing exercises in a table gives rows a real foreign key (FR-020) and lets the database do the search.
- "File storage: None" in the constitution means user-uploaded files. These are read-only bundled assets.

**Data facts** (from `exercises/Barbell_Squat.json`): `id` is a string slug (for example `Barbell_Squat`), `equipment` is a single string or null (values include `body only`), `instructions` is a string[], and `images` holds paths relative to `exercises/`.

**Alternatives considered**:
- *Hot-link images from raw.githubusercontent.com*: needs internet at run time, which breaks R-01 and the spec assumption.
- *Commit the dataset (about 97 MB) into this repo*: bloats the repo. Build-time download pinned to one commit is just as reproducible.
- *Keep the catalog in memory without a table*: the foreign key from rows would be lost.

**Search (SC-006)**: a case-insensitive `ILIKE '%term%'` on `name`, limited to 20 results, plus a `pg_trgm` GIN index on `name`. Under 1 s is easy for about 900 rows.

## R6. Authentication and sessions (FR-001 to FR-006)

**Decision**:
- **Sessions**: server-side sessions via `express-session` with the `connect-pg-simple` store (sessions kept in PostgreSQL, so nothing outside Compose). The cookie is `HttpOnly`, `SameSite=Lax`, and `Secure` in production. Expiry is a rolling 7 days.
- **Passwords**: hashed with Argon2id (`@node-rs/argon2`, which ships prebuilt binaries, so the Docker build needs no compiler).
- **Emails**: stored lowercased and trimmed, with a unique index on the normalized value. The uniqueness check doesn't filter out deleted accounts (R-14).
- **Failed logins**: always return the same 401 message. The password hash is checked even when the email is unknown, to reduce timing differences (FR-006).
- **CSRF**: `SameSite=Lax` plus requiring `Content-Type: application/json` on changing requests. No token is needed while web and API share one origin through the Vite proxy or the same host.

**Rationale**: Server sessions are the simplest secure option for one web client and can be revoked on logout (FR-004). Using PostgreSQL for the store avoids adding Redis (R-01, minimal services).

**Alternatives considered**: JWTs in localStorage were rejected because they are exposed to XSS and hard to revoke. A Redis session store was rejected as an extra service with no benefit at this scale.

## R7. Save model, history and the hash chain (FR-017a, FR-035, R-08)

**Decision**:
- The web keeps the whole program tree (weeks → days → blocks → columns/rows, notes, 1RMs) as a **draft** in client state while editing.
- **Save** sends `PUT /api/programs/:id/content` with the full tree and the `version` it started from. The API runs one DB transaction:
  1. Check that the user owns the program.
  2. Check `version` and return 409 if it's stale, for example after a save from another tab.
  3. Validate the tree with the shared Zod schema.
  4. Recompute bound weights and computed RPE on the server.
  5. Replace the normalized tree.
  6. Add **one** `ProgramHistory` entry.
  7. Bump `version` and `updatedAt`.
- The history entry stores the full program snapshot as JSON. Its hash is `SHA-256(canonicalJSON({ content: snapshot, ownerId, prevHash }))`, where canonical JSON sorts keys recursively. The first entry has `prevHash = null`.
- Program creation writes the first history entry. Metadata changes go through the same content save (name, unit, day labeling).

**Rationale**:
- One snapshot per Save makes "never destroy earlier states" trivial, and SC-009 can be checked by recomputing the chain.
- Replacing the child rows on Save is fine under R-10, which forbids physical deletion of **accounts and programs** only. Blocks and rows survive in history snapshots.
- Recomputing on the server means a tampered client can't store wrong computed values.

**Alternatives considered**:
- *Per-field patch operations*: harder to validate as a whole, and Save is all-or-nothing anyway.
- *Storing diffs instead of snapshots*: smaller, but rebuilding old states and checking hashes gets complicated. Programs are small (KBs).

## R8. Live calculation while editing (US6 with FR-017a)

**Decision**: While editing, the web calls `POST /api/calc/preview` with a debounce of about 300 ms. The request carries the program unit, the draft 1RMs and the rows that need computing; the response returns the computed weights and RPEs. The server recomputes again on Save (R7).

**Rationale**: The constitution places calculation logic in `apps/api/src/lib/calc`. Calling it remotely keeps one implementation instead of copying formulas into the web app.

**Alternatives considered**: Moving `calc` into `packages/shared` so the web could compute locally was rejected because it contradicts the constitution's folder rules (R-11 points to `apps/api/src/lib/calc`).

## R9. Module placement within the fixed module list

**Decision**:
- `users`: register, login, logout, and the current user.
- `programs`: programs, their content tree, 1RMs, the exercise catalog endpoints, and calc preview.
- `history`: reads a program's history and verifies its chain.
- `notes`, `coaching`, `shares`, `hub`: **not created** this iteration (Zero Shadow Code). Block notes are a block field saved with the program content.

**Rationale**: The constitution lists the allowed modules. The catalog only exists to fill program rows, so it goes in `programs` rather than a new, unlisted `exercises` module. The worker app isn't scaffolded because no background job is needed yet.

## R10. Testing stack

**Decision**:
- **Vitest** everywhere.
- **Supertest** against the Express app with a real PostgreSQL from Compose. Integration tests reset the schema with `prisma migrate reset` against a separate `pwr_bldr_test` database.
- **React Testing Library** for web components and route guards.
- Unit tests for `lib/calc`, `lib/hash` and the shared Zod schemas.

**Rationale**: One runner for all workspaces with native TypeScript and ESM. A real database is needed to test R-08, R-10 and R-14 meaningfully.

## R11. Web state and forms

**Decision**:
- **TanStack Query** for server reads (programs list, program content, exercise search and detail). Allowed by the constitution.
- The draft lives in a `useReducer` store inside the program detail route.
- `react-hook-form` with `@hookform/resolvers/zod` for the auth, add-block and column dialogs. These reuse `packages/shared` schemas (validation in both API and web, as the constitution requires).
- A `beforeunload` listener plus a React Router blocker show the unsaved-changes warning.

**Rationale**: These are standard and lightweight, and they work directly with shadcn/ui form components.
