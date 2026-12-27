# First failure of the coach's name checks (T101)

Run on 2026-12-27 in Docker Compose, before any change to the code: the checks of T099 and T100 on the
code of commit `f8756ee`.

| Check | Failure |
|---|---|
| `apps/api/tests/coaching.test.ts`, 4 of 20 tests | `access.coach` is the coach's email instead of "Coach Rivera" or "@owner" |
| `pnpm visual:009`, `state-trainee-coached` | "Program · Coached by coach@example.com" instead of "Program · Coached by Coach Rivera" |
| `pnpm visual:009`, `state-coaching-ended` | "@coach no longer has access." instead of "Coach Rivera no longer has access." |

Every other visual section passed. The web component tests only changed their example data, so they do
not fail first: the web app prints the name that the API sends.
