# Quickstart: validate sharing, tabs, duplication and set completion

## Prerequisites

- Docker with Compose. Everything runs from `docker/docker-compose.yml` (R-01).
- Back up the `db-data` volume first if your development data matters. Migration `0004` adds
  columns and the conversion step appends one history entry per program (research R13).

## Start and test

```bash
docker compose -f docker/docker-compose.yml up --build    # runs migrate deploy, then convertHistory
pnpm --filter @pwr-bldr/api test
pnpm --filter @pwr-bldr/web test
pnpm --filter @pwr-bldr/shared test
```

Expected: all suites pass; the API log shows the conversion count once and `0` on a restart.

## Accounts

Register three accounts in separate browser profiles: **coach@example.com**,
**ana@example.com** and **ben@example.com**. As the coach, create a program "Block A" with one
week, two training days, a block with Reps, Weight and RPE columns, and two exercises of three
sets each.

## Scenarios

| # | Steps | Expected | Spec |
|---|---|---|---|
| 1 | Coach opens "Block A" in viewing mode, then clicks Edit. | Share button in viewing mode only. | FR-002 |
| 2 | Share with `nobody@example.com`, with own email, with an empty field. | Field-level message each time; nothing created. | FR-003 |
| 3 | Share with Ben at Full. Ben opens it, edits a reps value and saves. | Coach sees Ben's change. Ben has no Share or Delete. | US1-5, FR-005 |
| 4 | Share with Ben again at View and copy. Ben reloads. | Read-only. "Copy to my programs" makes a program under Ben's Owned tab; edits there do not reach "Block A". | US1-6, R-16 |
| 5 | Coach revokes Ben's share. | "Block A" leaves Ben's list. Ben's copy stays. | FR-013 |
| 6 | Share with Ana at Trainee. | Coach: a new copy under Coached naming Ana. Ana: the copy under Shared naming the coach. "Block A" unchanged. | US1-7, FR-015 |
| 7 | Coach edits the copy: marks the Reps column feedbackable, saves. | Column shows as feedbackable; history has the entry. | FR-008a |
| 8 | Ana opens the copy. | No Edit button. Status is the first column. Reps has a performed field; Weight and RPE are read-only. | US4-1, US4-10/11 |
| 9 | Ana sets set 1 Completed, set 2 Attempted with notes "failed last rep", set 3 performed reps 4. | Each saves at once, in two clicks or fewer. | FR-026, SC-006 |
| 10 | Ana sets set 2 back to Pending, then Attempted. | Notes hide, then return. | FR-027 |
| 11 | Coach opens the copy in viewing mode. | Sees Ana's statuses, notes and performed reps. | FR-009, SC-007 |
| 12 | Coach clicks Edit, changes a weight. Meanwhile Ana marks set 1 of the second exercise Completed. Coach saves. | Save succeeds; Ana's status is kept. | FR-029a |
| 13 | Coach clicks Edit, sets set 1 to Pending. Meanwhile Ana sets set 1 Attempted. Coach saves. | Final status Attempted. History has two new entries: Pending, then Attempted. | R-18, FR-029 |
| 14 | Coach in viewing mode changes a status Ana changed after the coach's page loaded. | Same as 13: two entries, Ana's value final. | R-18 |
| 15 | Coach clicks Edit, duplicates week 1, day 1, and a block. | Copies appear right after each original with every set Pending and no performed values; Discard removes them; Save keeps them in one entry. | US3, FR-018 to FR-020 |
| 16 | Switch "Block A" to weekday labeling with Mon and Sun days; duplicate the Sun day. | Duplicate is disabled with a "week is full" reason. | FR-021 |
| 17 | As Ben (view and copy) and Ana (trainee), look for duplicate, add or drag controls. | None. | FR-022, R-04 |
| 18 | Coach revokes Ana's trainee share on the copy and confirms. | Copy leaves the coach's list (next request 404). Ana finds it under Owned and can edit it. History verifies, last entry owned by Ana. | FR-013a, R-09, SC-009 |
| 19 | Coach shares "Block A" with Ana at Trainee twice. | Two separate coached copies. | FR-004 |
| 20 | Coach uses a custom exercise in "Block A" and shares at Full with Ben. | Ben sees its details and images in the program, but not in exercise search. Ben can save the program. | FR-011 |
| 21 | Each user opens each tab. | Tabs contain exactly the expected programs; empty tabs show their own message; no other filters. | US2, SC-004 |
| 22 | With Ben's session, call each route of [contracts/api.md](./contracts/api.md) on a program he holds at View and copy. | Only view and copy succeed; others 403. On a program he has no share of: 404. | FR-012, SC-002 |

## History checks

`GET /api/programs/:id/history/verify` as the owner returns `{ valid: true }` after every
scenario above, including the ownership transfer in 18.
