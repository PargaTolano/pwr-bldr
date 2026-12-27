# Quickstart: Validate Feature 009

Details: [contracts/api.md](contracts/api.md), [contracts/ui.md](contracts/ui.md),
[data-model.md](data-model.md).

## Run

```bash
docker compose -f docker/docker-compose.yml up --build                               # app
docker compose -f docker/docker-compose.yml run --rm api pnpm -r typecheck
docker compose -f docker/docker-compose.yml run --rm api pnpm -r test
pnpm visual:009                                                                      # visual check
```

Back up `db-data` before the first start (see README): the migration changes existing data.

## Automated evidence

| Criterion | Test |
|---|---|
| SC-001 no leaks | `apps/api/tests/planView.test.ts`, `visibility.test.ts` |
| SC-002 forbidden actions | `visibility.test.ts`, `copy.test.ts`, `ratings.test.ts`, `reviews.test.ts` |
| SC-004 Hub under 1 s | `hub.test.ts`, 1,000 seeded public programs |
| SC-006 counts and orders | `hub.test.ts`, `ratings.test.ts`, `publicProfile.test.ts` |
| SC-007 frames | `frames/report.md` |
| SC-008 nothing lost | the existing suites, changed only where copying is now refused |

## By hand

Use three accounts: `owner@`, `friend@` and `stranger@example.com`.

1. **Publish**: as owner, build a program with a 1RM, percentages, completed sets and notes. Choose
   Public and save. As stranger, open its address. Expect Pending sets, no done values or notes, "not
   set" lifts and empty weights. In the browser's network panel, expect none of the hidden values.
2. **Copy**: as stranger, copy it, rename the copy and save. Expect no error. Enter a 1RM: weights
   appear. As owner, expect "1 copy".
3. **Private**: as owner, choose Private and save. Expect the dialog to mention 1 copy, in the
   singular. As stranger, expect "not found". As friend with view and copy, expect "Copying is off".
4. **Duplicate**: as owner, duplicate a public program, give it the same name and publish. Expect
   "You already published this exact program." with the draft intact.
5. **Hub**: search, add two tags, sort by Stars, open a program, go back. Expect the same state.
6. **Coaching**: share as trainee with friend. As friend, end coaching. Expect ownership and the
   notice; dismiss it and log in elsewhere: it stays dismissed. As owner, expect no access.
7. **Profile, reviews and requests** (after the account feature): open `/@owner` logged out. Expect
   login, then the profile. Send, cancel, resend and accept a request.

## Upgrade check

Start the previous version with data, then this one. Expect every program private, no new history
entries, no old "Coaching ended" notices, and existing copies counted. After merging the account
feature, start it on a database that already has `0008`: `0007` must apply.

**History hashes** (FR-013a, FR-013b): on a database from before `0009`, expect every
`GET /programs/:id/history/verify` to be valid, the same number of entries with unchanged snapshots,
and nothing recalculated on the next start. Alter one old snapshot before upgrading: the start stops,
names the program, and no hash has changed. Then create two empty programs with one name, and copy an
empty public program twice: all succeed.

## Results (2026-12-27)

The first results predate the history hash change; the "History hashes" result covers it.

- **Typecheck and tests**: all pass (510 API, 435 web and 1 todo, 89 shared). With seven test jobs at
  once, `packages/shared/tests/units.test.ts` can reach its 5 s limit; it passes on its own.
- **Visual check**: no open differences and a clean audit from 390 to 1920 px. The design owner
  accepted every recorded difference on 2026-12-27 (T088, `review/all.html`).
- **By hand, 1 to 7**: all as expected, in Chromium driven by a script, with new accounts. In step 3 the
  stranger reads "You no longer have access to this program.", the same as for a program that does not exist.
- **Handles**: `/@vite`, `/@fs` and `/@john.doe` open the app on the development server.
- **Upgrade from before 009** (`daa2f51`, with a copy, an active and an ended coaching): every program
  private, history unchanged at 13 entries, the old ending has no notice, 1 copy counted, all 3 users
  log in.
- **Upgrade from 009 Part A** (`836072e`, which already has `0008`): `0007` applied, the public program
  stayed public with its copy, history unchanged at 14 entries, all 3 users log in.
- **History hashes** (T098): typecheck and all tests pass (519 API, 435 web and 1 todo, 89 shared). Two
  databases of 13 entries were upgraded, one from `daa2f51` directly and one through `01403ba`: the
  same entries and snapshots, new hashes, all 8 programs' histories valid, and nothing recalculated on the
  next start. With one altered snapshot the API stopped, named the program and entry, and changed no
  hash; `01403ba` then started again. Identical empty programs could be created, and one copied, twice
  by each of 3 users. The visual check was not repeated, because no screen changed.
- **Coach's name** (T103): typecheck and all tests pass (521 API, 435 web and 1 todo, 89 shared). The visual
  check has no open differences, now without the exceptions #4 and #18: the trainee reads "Coached by
  Coach Rivera" and "Coach Rivera no longer has access.", as drawn.
- **Second review** (2026-12-27, `review/index.html`): the design owner accepted the 3 screens that name the
  coach and the 14 screens without a design. The decisions are in `review/decisions.json`.
